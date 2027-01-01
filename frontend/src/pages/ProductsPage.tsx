import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createColumnHelper,
  getCoreRowModel,
  useReactTable,
  type PaginationState,
  type SortingState,
  type Updater,
} from '@tanstack/react-table';
import {
  CheckCircle2, ChevronLeft, ChevronRight, Eye, ImagePlus, Loader2, Package, Pencil, Plus,
  RotateCcw, Search, Star, Trash2, TriangleAlert, X,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import {
  createProduct, deleteProduct, deleteProductImage, fetchCategories, fetchProduct,
  fetchProducts, setPrimaryProductImage, updateProduct, uploadProductImages,
  type ProductSortKey,
} from '@/api/catalog';
import { ApiError } from '@/api/http';
import type { Category, Product, ProductImage, ProductInput } from '@/types';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatDate, formatDateTime, formatMoney, formatNumber } from '@/lib/format';
import { DataTable } from '@/components/ui/DataTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';

const PAGE_SIZES = [10, 20, 50];
const MAX_IMAGES = 8;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const SORT_COLUMNS: Record<string, ProductSortKey> = {
  name: 'name',
  price: 'price',
  stock: 'stock',
  status: 'status',
  createdAt: 'created_at',
};

function errorText(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) return error.message;
  return 'Something went wrong, please try again.';
}

function slugifyPreview(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 200);
}

/* -------------------------------------------------------------------------- */
/*                              Create / edit form                            */
/* -------------------------------------------------------------------------- */

interface ProductFormState {
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  price: string;
  comparePrice: string;
  stock: string;
  status: 'draft' | 'published';
  isFeatured: boolean;
  shortDescription: string;
  description: string;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  slug: '',
  sku: '',
  categoryId: '',
  price: '',
  comparePrice: '',
  stock: '0',
  status: 'draft',
  isFeatured: false,
  shortDescription: '',
  description: '',
};

function toForm(product: Product): ProductFormState {
  return {
    name: product.name,
    slug: product.slug,
    sku: product.sku ?? '',
    categoryId: product.category ? String(product.category.id) : '',
    price: String(product.price),
    comparePrice: product.comparePrice !== null ? String(product.comparePrice) : '',
    stock: String(product.stock),
    status: product.status,
    isFeatured: product.isFeatured,
    shortDescription: product.shortDescription ?? '',
    description: product.description ?? '',
  };
}

interface PendingImage {
  file: File;
  url: string;
}

function ProductForm({
  productId, categories, onClose, onSaved,
}: {
  productId: number | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (product: Product, wasEdit: boolean, uploadError: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const editing = productId !== null;
  const [form, setForm] = useState<ProductFormState | null>(editing ? null : EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(editing);
  const [pending, setPending] = useState<PendingImage[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef<PendingImage[]>(pending);
  const initializedRef = useRef(false);
  pendingRef.current = pending;

  useEffect(() => () => {
    pendingRef.current.forEach((item) => URL.revokeObjectURL(item.url));
  }, []);

  // Full product detail (description + images) for the edit form. Later refetches
  // (after image changes) must not reset what the user has already typed.
  const detailQuery = useQuery({
    queryKey: ['products', 'detail', productId],
    queryFn: ({ signal }) => fetchProduct(productId as number, signal),
    enabled: editing,
    staleTime: 0,
  });

  useEffect(() => {
    if (!editing || initializedRef.current) return;
    if (detailQuery.data?.data && !detailQuery.isFetching) {
      initializedRef.current = true;
      setForm(toForm(detailQuery.data.data));
    }
  }, [editing, detailQuery.data, detailQuery.isFetching]);

  const existingImages: ProductImage[] = detailQuery.data?.data.images ?? [];

  const departments = useMemo(
    () => categories
      .filter((category) => category.parentId === null)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [categories],
  );
  const imageMutation = useMutation({
    mutationFn: async (action: { type: 'primary' | 'delete'; imageId: number }) => {
      if (productId === null) throw new Error('Save the product before changing images.');
      return action.type === 'primary'
        ? setPrimaryProductImage(productId, action.imageId)
        : deleteProductImage(productId, action.imageId);
    },
    onSuccess: () => {
      setFormError(null);
      if (productId !== null) {
        queryClient.invalidateQueries({ queryKey: ['products', 'detail', productId] });
        queryClient.invalidateQueries({ queryKey: ['products', 'list'] });
      }
    },
    onError: (error) => setFormError(errorText(error)),
  });

  const mutation = useMutation({
    mutationFn: async () => {
      if (!form) throw new Error('The product form is not ready yet.');
      const payload: ProductInput = {
        name: form.name.trim(),
        category_id: form.categoryId ? Number(form.categoryId) : null,
        price: form.price.trim(),
        compare_price: form.comparePrice.trim() === '' ? null : form.comparePrice.trim(),
        stock: form.stock.trim() === '' ? 0 : form.stock.trim(),
        status: form.status,
        is_featured: form.isFeatured,
        short_description: form.shortDescription.trim() || null,
        description: form.description.trim() || null,
        sku: form.sku.trim() || null,
      };
      const slug = form.slug.trim();
      if (slug && (editing || slugTouched)) payload.slug = slug;

      const saved = productId !== null
        ? (await updateProduct(productId, payload)).data
        : (await createProduct(payload)).data;

      let uploadError: string | null = null;
      if (pending.length > 0) {
        try {
          await uploadProductImages(saved.id, pending.map((item) => item.file));
        } catch (error) {
          uploadError = errorText(error);
        }
      }
      return { product: saved, uploadError };
    },
    onSuccess: ({ product, uploadError }) => {
      pendingRef.current.forEach((item) => URL.revokeObjectURL(item.url));
      onSaved(product, editing, uploadError);
    },
  });

  if (!form) {
    return (
      <Modal
        open
        size="lg"
        title="Edit product"
        onClose={onClose}
        footer={<button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>}
      >
        {detailQuery.isError ? (
          <div className="alert alert--error" role="alert">
            <TriangleAlert size={17} />
            <div>
              <strong>Could not load the product</strong>
              <span>{errorText(detailQuery.error)}</span>
            </div>
          </div>
        ) : (
          <div className="modal__loading"><Loader2 size={16} className="spin" /> Loading product…</div>
        )}
      </Modal>
    );
  }

  const update = (patch: Partial<ProductFormState>) => setForm((previous) => (previous ? { ...previous, ...patch } : previous));

  const onNameChange = (value: string) => {
    if (editing) {
      update({ name: value });
      return;
    }
    setForm((previous) => (previous ? {
      ...previous,
      name: value,
      slug: slugTouched ? previous.slug : slugifyPreview(value),
    } : previous));
  };

  const childrenOf = (parentId: number) => categories
    .filter((category) => category.parentId === parentId)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

  /* ---------------------------- images: pick/remove --------------------------- */

  const addFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const incoming = Array.from(list);
    const problems: string[] = [];
    const accepted: File[] = [];
    const slotsLeft = MAX_IMAGES - (existingImages.length + pending.length);

    incoming.forEach((file) => {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        problems.push(`${file.name}: unsupported type (JPG, PNG, WEBP or GIF only)`);
      } else if (file.size > MAX_IMAGE_BYTES) {
        problems.push(`${file.name}: larger than 5 MB`);
      } else if (accepted.length >= slotsLeft) {
        problems.push(`Only ${MAX_IMAGES} images per product`);
      } else {
        accepted.push(file);
      }
    });

    setFileError(problems.length ? Array.from(new Set(problems)).join(' · ') : null);
    if (accepted.length) {
      setPending((previous) => [
        ...previous,
        ...accepted.map((file) => ({ file, url: URL.createObjectURL(file) })),
      ]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removePending = (index: number) => {
    setPending((previous) => {
      const next = [...previous];
      const [removed] = next.splice(index, 1);
      if (removed) URL.revokeObjectURL(removed.url);
      return next;
    });
  };

  /* --------------------------------- saving ---------------------------------- */

  const canSubmit = form.name.trim().length >= 2 && form.price.trim() !== '' && !mutation.isPending;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    setFormError(null);
    mutation.mutate();
  };

  const totalImages = existingImages.length + pending.length;
  const saving = mutation.isPending || imageMutation.isPending;

  return (
    <Modal
      open
      size="lg"
      title={editing ? `Edit “${form.name}”` : 'Add product'}
      subtitle={editing
        ? 'Update details, pricing, stock, category and photos. Published changes reach the storefront immediately.'
        : 'Create a product as a draft or publish it straight away, and upload up to 8 photos.'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="product-form" className="btn btn--primary" disabled={!canSubmit}>
            {mutation.isPending ? <Loader2 size={15} className="spin" /> : null}
            {mutation.isPending
              ? (pending.length ? 'Saving & uploading…' : 'Saving…')
              : editing ? 'Save changes' : 'Create product'}
          </button>
        </>
      }
    >
      {formError || mutation.isError ? (
        <div className="alert alert--error" role="alert">
          <TriangleAlert size={17} />
          <div>
            <strong>Could not save the product</strong>
            <span>{formError ?? errorText(mutation.error)}</span>
          </div>
        </div>
      ) : null}

      <form id="product-form" className="form-grid" onSubmit={submit} noValidate>
        <label className="form-row" htmlFor="prod-name">
          <span>Product name <em>*</em></span>
          <input
            id="prod-name"
            name="name"
            value={form.name}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="e.g. Hisense 205L Double Door Refrigerator"
            maxLength={200}
            autoFocus
            required
          />
        </label>

        <div className="form-grid-2">
          <label className="form-row" htmlFor="prod-slug">
            <span>Slug <small>{editing ? 'used in storefront filters' : 'auto-generated from the name'}</small></span>
            <input
              id="prod-slug"
              name="slug"
              className="mono"
              value={form.slug}
              onChange={(event) => {
                setSlugTouched(true);
                update({ slug: event.target.value.toLowerCase() });
              }}
              placeholder="hisense-205l-double-door-refrigerator"
              maxLength={220}
              spellCheck={false}
            />
          </label>
          <label className="form-row" htmlFor="prod-sku">
            <span>SKU <small>optional · must be unique</small></span>
            <input
              id="prod-sku"
              name="sku"
              className="mono"
              value={form.sku}
              onChange={(event) => update({ sku: event.target.value })}
              placeholder="IKI-HS205"
              maxLength={80}
              spellCheck={false}
            />
          </label>
        </div>

        <div className="form-grid-2">
          <label className="form-row" htmlFor="prod-category">
            <span>Category</span>
            <select
              id="prod-category"
              name="category_id"
              value={form.categoryId}
              onChange={(event) => update({ categoryId: event.target.value })}
            >
              <option value="">Uncategorised</option>
              {departments.map((department) => {
                const children = childrenOf(department.id);
                return children.length > 0 ? (
                  <optgroup key={department.id} label={department.name}>
                    <option value={String(department.id)}>{department.name} (department)</option>
                    {children.map((child) => (
                      <option key={child.id} value={String(child.id)}>{child.name}</option>
                    ))}
                  </optgroup>
                ) : (
                  <option key={department.id} value={String(department.id)}>{department.name}</option>
                );
              })}
            </select>
          </label>
          <label className="form-row" htmlFor="prod-status">
            <span>Status</span>
            <select
              id="prod-status"
              name="status"
              value={form.status}
              onChange={(event) => update({ status: event.target.value as 'draft' | 'published' })}
            >
              <option value="draft">Draft — hidden from the storefront</option>
              <option value="published">Published — visible in the storefront</option>
            </select>
          </label>
        </div>

        <div className="form-grid-3">
          <label className="form-row" htmlFor="prod-price">
            <span>Price (TSh) <em>*</em></span>
            <input
              id="prod-price"
              name="price"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={form.price}
              onChange={(event) => update({ price: event.target.value })}
              placeholder="985000"
              required
            />
          </label>
          <label className="form-row" htmlFor="prod-compare">
            <span>Compare-at price <small>optional</small></span>
            <input
              id="prod-compare"
              name="compare_price"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={form.comparePrice}
              onChange={(event) => update({ comparePrice: event.target.value })}
              placeholder="1090000"
            />
          </label>
          <label className="form-row" htmlFor="prod-stock">
            <span>Stock</span>
            <input
              id="prod-stock"
              name="stock"
              type="number"
              inputMode="numeric"
              min={0}
              step="1"
              value={form.stock}
              onChange={(event) => update({ stock: event.target.value })}
            />
          </label>
        </div>

        <label className="form-check" htmlFor="prod-featured">
          <input
            id="prod-featured"
            name="is_featured"
            type="checkbox"
            checked={form.isFeatured}
            onChange={(event) => update({ isFeatured: event.target.checked })}
          />
          <span>
            <strong>Featured product</strong>
            <small>Shown in the storefront “Featured” tab and Top Offers</small>
          </span>
        </label>

        <label className="form-row" htmlFor="prod-short">
          <span>Short description <small>optional · max 500 characters</small></span>
          <input
            id="prod-short"
            name="short_description"
            value={form.shortDescription}
            onChange={(event) => update({ shortDescription: event.target.value })}
            placeholder="Low-noise top-mount refrigerator with a separate freezer and adjustable shelves."
            maxLength={500}
          />
        </label>

        <label className="form-row" htmlFor="prod-desc">
          <span>Description <small>optional</small></span>
          <textarea
            id="prod-desc"
            name="description"
            rows={4}
            maxLength={10000}
            value={form.description}
            onChange={(event) => update({ description: event.target.value })}
            placeholder="Full product description…"
          />
        </label>

        <div className="form-section-title">
          <span>Images</span>
          <small>{totalImages} of {MAX_IMAGES} · the primary image is used on cards and in the storefront</small>
        </div>

        {fileError ? (
          <div className="alert alert--error" role="alert">
            <TriangleAlert size={17} />
            <div>
              <strong>Some files were skipped</strong>
              <span>{fileError}</span>
            </div>
          </div>
        ) : null}

        {totalImages > 0 ? (
          <div className="img-grid">
            {existingImages.map((image) => (
              <div key={`existing-${image.id}`} className="img-tile">
                <img src={image.path} alt={image.altText ?? ''} />
                {image.isPrimary ? <span className="img-tile__primary">Primary</span> : null}
                <div className="img-tile__actions">
                  {!image.isPrimary ? (
                    <button
                      type="button"
                      onClick={() => imageMutation.mutate({ type: 'primary', imageId: image.id })}
                      title="Make primary image"
                      aria-label="Make primary image"
                      disabled={saving}
                    >
                      <Star size={13} />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="is-danger"
                    onClick={() => {
                      if (window.confirm('Delete this image?')) imageMutation.mutate({ type: 'delete', imageId: image.id });
                    }}
                    title="Delete image"
                    aria-label="Delete image"
                    disabled={saving}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
            {pending.map((item, index) => (
              <div key={`pending-${index}-${item.file.name}`} className="img-tile">
                <img src={item.url} alt={item.file.name} />
                <span className="img-tile__new">New</span>
                <div className="img-tile__actions">
                  <button
                    type="button"
                    className="is-danger"
                    onClick={() => removePending(index)}
                    title="Remove from upload"
                    aria-label={`Remove ${item.file.name}`}
                    disabled={saving}
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <span className="form-hint">No images yet — add up to {MAX_IMAGES} photos.</span>
        )}

        <div className="img-upload">
          <label className="img-upload__btn" htmlFor="prod-images">
            <ImagePlus size={16} /> Add images
            <input
              id="prod-images"
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_IMAGE_TYPES.join(',')}
              multiple
              onChange={(event) => addFiles(event.target.files)}
              disabled={saving || totalImages >= MAX_IMAGES}
            />
          </label>
          <span className="img-upload__hint">
            JPG, PNG, WEBP or GIF · up to {MAX_IMAGES} images · 5 MB each{editing ? '' : ' · uploaded when you save'}
          </span>
        </div>
      </form>
    </Modal>
  );
}

function ProductFormModal({
  open, productId, categories, onClose, onSaved,
}: {
  open: boolean;
  productId: number | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (product: Product, wasEdit: boolean, uploadError: string | null) => void;
}) {
  if (!open) return null;
  return (
    <ProductForm
      key={productId ?? 'new'}
      productId={productId}
      categories={categories}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*                                Delete dialog                               */
/* -------------------------------------------------------------------------- */

function DeleteProductModal({
  product, onClose, onDeleted,
}: {
  product: Product | null;
  onClose: () => void;
  onDeleted: (product: Product) => void;
}) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (id: number) => deleteProduct(id),
    onSuccess: (_result, _id) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['storefront'] });
      if (product) onDeleted(product);
    },
  });

  useEffect(() => {
    if (product) mutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  if (!product) return null;

  return (
    <Modal
      open
      size="sm"
      title="Delete product"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate(product.id)}
          >
            {mutation.isPending ? <Loader2 size={15} className="spin" /> : <Trash2 size={15} />}
            {mutation.isPending ? 'Deleting…' : 'Delete product'}
          </button>
        </>
      }
    >
      <p className="modal__text">
        Delete <strong>{product.name}</strong>? It will be removed from the admin and the storefront
        {product.imageCount > 0 ? `, together with its ${product.imageCount} ${product.imageCount === 1 ? 'image' : 'images'}` : ''}.
        This cannot be undone.
      </p>
      {mutation.isError ? (
        <div className="alert alert--error" role="alert">
          <TriangleAlert size={17} />
          <div>
            <strong>Delete failed</strong>
            <span>{errorText(mutation.error)}</span>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function ViewProductModal({
  productId,
  onClose,
  onEdit,
}: {
  productId: number | null;
  onClose: () => void;
  onEdit: (id: number) => void;
}) {
  const [activeImage, setActiveImage] = useState(0);
  const detailQuery = useQuery({
    queryKey: ['products', 'detail', productId],
    queryFn: ({ signal }) => fetchProduct(productId as number, signal),
    enabled: productId !== null,
    staleTime: 0,
  });

  useEffect(() => {
    setActiveImage(0);
  }, [productId]);

  if (productId === null) return null;
  const product = detailQuery.data?.data;
  const images = product?.images ?? [];
  const shown = images.length > 0 ? Math.min(activeImage, images.length - 1) : 0;
  const active = images[shown];

  return (
    <Modal
      open
      size="lg"
      title="Product details"
      subtitle={product ? product.slug : 'Loading…'}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>Close</button>
          {product ? (
            <button type="button" className="btn btn--primary" onClick={() => onEdit(product.id)}>
              <Pencil size={15} /> Edit product
            </button>
          ) : null}
        </>
      )}
    >
      {detailQuery.isError ? (
        <div className="alert alert--error" role="alert">
          <TriangleAlert size={17} />
          <div>
            <strong>Could not load the product</strong>
            <span>{errorText(detailQuery.error)}</span>
          </div>
        </div>
      ) : !product ? (
        <div className="modal__loading"><Loader2 size={16} className="spin" /> Loading product…</div>
      ) : (
        <div className="pv">
          <div className="pv__gallery">
            <div className="pv__main">
              {active ? <img src={active.path} alt={active.altText ?? product.name} /> : <Package size={38} />}
            </div>
            {images.length > 1 ? (
              <div className="pv__thumbs">
                {images.map((image, index) => (
                  <button
                    key={image.id}
                    type="button"
                    className={`pv__thumb ${index === shown ? 'is-active' : ''}`}
                    onClick={() => setActiveImage(index)}
                    aria-label={`Show image ${index + 1} of ${product.name}`}
                  >
                    <img src={image.path} alt={image.altText ?? ''} />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="pv__head">
            <StatusBadge status={product.status} />
            {product.isFeatured ? (
              <Badge tone="warning"><Star size={12} /> Featured</Badge>
            ) : null}
            {product.category ? <Badge tone="info">{product.category.name}</Badge> : null}
          </div>

          <h3 className="pv__title">{product.name}</h3>

          <div className="pv__price">
            <strong>{formatMoney(product.price)}</strong>
            {product.comparePrice ? <s>{formatMoney(product.comparePrice)}</s> : null}
            {product.comparePrice && product.comparePrice > product.price ? (
              <Badge tone="danger">
                -{Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100)}%
              </Badge>
            ) : null}
          </div>

          <dl className="pv__meta">
            <div className="pv__fact">
              <dt>Stock</dt>
              <dd>
                {product.stock === 0 ? (
                  <Badge tone="danger"><span className="badge__dot" /> Out of stock</Badge>
                ) : product.stock <= 5 ? (
                  <Badge tone="warning"><span className="badge__dot" /> Only {formatNumber(product.stock)} left</Badge>
                ) : (
                  <strong>{formatNumber(product.stock)} units</strong>
                )}
              </dd>
            </div>
            <div className="pv__fact">
              <dt>SKU</dt>
              <dd><span className="mono">{product.sku ?? '—'}</span></dd>
            </div>
            <div className="pv__fact">
              <dt>Category</dt>
              <dd>{product.category?.name ?? 'Uncategorised'}</dd>
            </div>
            <div className="pv__fact">
              <dt>Images</dt>
              <dd>{product.imageCount}</dd>
            </div>
            <div className="pv__fact">
              <dt>Created</dt>
              <dd>{formatDateTime(product.createdAt)}</dd>
            </div>
            <div className="pv__fact">
              <dt>Updated</dt>
              <dd>{formatDateTime(product.updatedAt)}</dd>
            </div>
          </dl>

          <div className="pv__section">
            <h4>Short description</h4>
            <p>{product.shortDescription || '—'}</p>
          </div>
          <div className="pv__section">
            <h4>Description</h4>
            <p>{product.description || '—'}</p>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Page                                     */
/* -------------------------------------------------------------------------- */

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState<'' | 'published' | 'draft'>('');
  // Category filter lives in the URL (?category=<id>) so links from the categories
  // page (and reloads) land on the right filtered list.
  const categoryFilter = searchParams.get('category') ?? '';
  const setCategoryFilter = (value: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set('category', value);
      else next.delete('category');
      return next;
    }, { replace: true });
  };
  const [stockFilter, setStockFilter] = useState<'' | 'in_stock' | 'low_stock' | 'out_of_stock'>('');
  const [sorting, setSorting] = useState<SortingState>([{ id: 'createdAt', desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [viewingId, setViewingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; title: string; text: string } | null>(null);

  useEffect(() => {
    if (!notice) return undefined;
    const id = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }, [debouncedSearch, statusFilter, categoryFilter, stockFilter]);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(signal),
  });

  const sortState = sorting[0];
  const sortKey: ProductSortKey = (sortState && SORT_COLUMNS[sortState.id]) || 'created_at';
  const order: 'asc' | 'desc' = sortState ? (sortState.desc ? 'desc' : 'asc') : 'desc';
  const categoryId = categoryFilter ? Number(categoryFilter) : null;

  const productsQuery = useQuery({
    queryKey: ['products', 'list', pagination.pageIndex, pagination.pageSize, debouncedSearch, statusFilter, categoryId, stockFilter, sortKey, order],
    queryFn: ({ signal }) =>
      fetchProducts(
        {
          page: pagination.pageIndex + 1,
          limit: pagination.pageSize,
          search: debouncedSearch || undefined,
          status: statusFilter,
          categoryId,
          stockStatus: stockFilter,
          sort: sortKey,
          order,
        },
        signal,
      ),
    placeholderData: keepPreviousData,
  });

  // If the server clamped the page (e.g. the result set shrank), sync back.
  // Skip while a page request is in flight: with keepPreviousData the meta still
  // belongs to the previous page and would otherwise undo the user's navigation.
  useEffect(() => {
    if (productsQuery.isFetching) return;
    const meta = productsQuery.data?.meta;
    if (meta && meta.page !== pagination.pageIndex + 1) {
      setPagination((prev) => ({ ...prev, pageIndex: meta.page - 1 }));
    }
  }, [productsQuery.data, productsQuery.isFetching, pagination.pageIndex]);

  const openCreate = () => {
    setEditingId(null);
    setFormOpen(true);
  };
  const openView = (id: number) => setViewingId(id);
  const openEdit = (id: number) => {
    setEditingId(id);
    setFormOpen(true);
  };
  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
  };

  const columnHelper = createColumnHelper<Product>();
  const columns = [
    columnHelper.accessor('name', {
      header: 'Product',
      size: 320,
      cell: (info) => {
        const product = info.row.original;
        return (
          <div className="product-cell">
            <span className="product-thumb">
              {product.image ? <img src={product.image} alt="" /> : <Package size={18} />}
            </span>
            <div className="product-cell__text">
              <strong>{info.getValue()}</strong>
              <span>
                {product.slug}
                {product.imageCount > 0 ? ` · ${product.imageCount} image${product.imageCount === 1 ? '' : 's'}` : ''}
              </span>
            </div>
          </div>
        );
      },
    }),
    columnHelper.accessor('sku', {
      header: 'SKU',
      size: 130,
      enableSorting: false,
      cell: (info) => <span className="mono">{info.getValue() ?? '—'}</span>,
    }),
    columnHelper.accessor((row) => row.category?.name ?? 'Uncategorised', {
      id: 'category',
      header: 'Category',
      enableSorting: false,
      cell: (info) => <span className="cell-soft">{info.getValue()}</span>,
    }),
    columnHelper.accessor('price', {
      header: 'Price',
      cell: (info) => (
        <div className="price-cell">
          <strong>{formatMoney(info.getValue())}</strong>
          {info.row.original.comparePrice ? <s>{formatMoney(info.row.original.comparePrice)}</s> : null}
        </div>
      ),
    }),
    columnHelper.accessor('stock', {
      header: 'Stock',
      cell: (info) => {
        const stock = info.getValue();
        const tone = stock === 0 ? 'stock--out' : stock <= 5 ? 'stock--low' : '';
        return <span className={`stock ${tone}`}>{stock === 0 ? 'Out of stock' : `${formatNumber(stock)} units`}</span>;
      },
    }),
    columnHelper.accessor('status', {
      header: 'Status',
      enableSorting: false,
      cell: (info) => <StatusBadge status={info.getValue()} />,
    }),
    columnHelper.accessor('createdAt', {
      id: 'createdAt',
      header: 'Created',
      cell: (info) => <span className="cell-soft nowrap">{formatDate(info.getValue())}</span>,
    }),
    columnHelper.display({
      id: 'actions',
      header: '',
      size: 132,
      cell: (info) => {
        const product = info.row.original;
        return (
          <div className="row-actions">
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              onClick={() => openView(product.id)}
              title={`View ${product.name}`}
              aria-label={`View ${product.name}`}
            >
              <Eye size={15} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              onClick={() => openEdit(product.id)}
              title={`Edit ${product.name}`}
              aria-label={`Edit ${product.name}`}
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--sm icon-btn--danger"
              onClick={() => setDeleting(product)}
              title={`Delete ${product.name}`}
              aria-label={`Delete ${product.name}`}
            >
              <Trash2 size={15} />
            </button>
          </div>
        );
      },
    }),
  ];

  const table = useReactTable({
    data: productsQuery.data?.data ?? [],
    columns,
    state: { sorting, pagination },
    manualPagination: true,
    manualSorting: true,
    pageCount: productsQuery.data?.meta.totalPages ?? 0,
    enableMultiSort: false,
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: (updater: Updater<SortingState>) => {
      setSorting((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    },
    onPaginationChange: (updater: Updater<PaginationState>) => {
      setPagination((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    },
  });

  const meta = productsQuery.data?.meta;
  const total = meta?.total ?? 0;
  const currentPage = meta?.page ?? pagination.pageIndex + 1;
  const totalPages = meta?.totalPages ?? 1;
  const from = total > 0 ? (currentPage - 1) * pagination.pageSize + 1 : 0;
  const to = Math.min(total, currentPage * pagination.pageSize);
  const hasActiveFilters = Boolean(searchInput || statusFilter || categoryFilter || stockFilter);

  const resetFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setCategoryFilter('');
    setStockFilter('');
  };

  const onSaved = (product: Product, wasEdit: boolean, uploadError: string | null) => {
    queryClient.invalidateQueries({ queryKey: ['products'] });
    queryClient.invalidateQueries({ queryKey: ['categories'] });
    queryClient.invalidateQueries({ queryKey: ['storefront'] });
    closeForm();

    if (uploadError) {
      setNotice({
        kind: 'error',
        title: 'Product saved, but image upload failed',
        text: `“${product.name}” was saved. ${uploadError} Re-open the product to upload the images again.`,
      });
      return;
    }
    setNotice({
      kind: 'success',
      title: wasEdit ? 'Product updated' : 'Product created',
      text: `“${product.name}” ${wasEdit ? 'was updated' : 'was added'} as ${product.status === 'published' ? 'published' : 'a draft'}.`,
    });
  };

  return (
    <div className="page">
      <PageHeader
        title="Products"
        description="Create, edit, publish and manage product photos — server-side pagination, search and sorting with TanStack Query + TanStack Table."
        actions={
          <button type="button" className="btn btn--primary" onClick={openCreate}>
            <Plus size={16} /> Add product
          </button>
        }
      />

      {notice ? (
        <div className={`alert alert--${notice.kind === 'error' ? 'error' : 'success'}`} role="status">
          {notice.kind === 'error' ? <TriangleAlert size={17} /> : <CheckCircle2 size={17} />}
          <div>
            <strong>{notice.title}</strong>
            <span>{notice.text}</span>
          </div>
        </div>
      ) : null}

      <div className="toolbar">
        <div className="toolbar__search">
          <Search size={16} />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name, SKU or slug…"
            aria-label="Search products"
          />
        </div>

        <div className="toolbar__filters">
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as '' | 'published' | 'draft')}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {(categoriesQuery.data?.data ?? []).map((category) => (
              <option key={category.id} value={String(category.id)}>
                {category.parentId ? `— ${category.name}` : category.name}
              </option>
            ))}
          </select>

          <select
            value={stockFilter}
            onChange={(event) => setStockFilter(event.target.value as '' | 'in_stock' | 'low_stock' | 'out_of_stock')}
            aria-label="Filter by stock status"
          >
            <option value="">All stock</option>
            <option value="in_stock">In stock</option>
            <option value="low_stock">Low stock (≤ 5 units)</option>
            <option value="out_of_stock">Out of stock</option>
          </select>

          {hasActiveFilters ? (
            <button type="button" className="btn btn--ghost btn--sm" onClick={resetFilters}>
              <RotateCcw size={14} /> Reset
            </button>
          ) : null}
        </div>

        <div className="toolbar__spacer" />

        <label className="toolbar__pagesize">
          <span>Rows</span>
          <select
            value={pagination.pageSize}
            onChange={(event) =>
              setPagination({ pageIndex: 0, pageSize: Number(event.target.value) })
            }
            aria-label="Rows per page"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </label>
      </div>

      {productsQuery.isError ? (
        <div className="alert alert--error">
          <TriangleAlert size={17} />
          <div>
            <strong>Could not load products</strong>
            <span>{productsQuery.error.message}</span>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => productsQuery.refetch()}>
            Retry
          </button>
        </div>
      ) : null}

      <DataTable
        table={table}
        loading={productsQuery.isPending}
        emptyTitle={hasActiveFilters ? 'No products match your filters' : 'No products yet'}
        emptyText={
          hasActiveFilters
            ? 'Try a different search term or reset the filters.'
            : 'Use “Add product” to create your first product.'
        }
      />

      <div className="table-footer">
        <span className="table-footer__info">
          {productsQuery.isPending
            ? 'Loading products…'
            : total === 0
              ? 'No products found'
              : `Showing ${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(total)} products`}
        </span>
        <div className="pager">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage() || productsQuery.isFetching}
          >
            <ChevronLeft size={15} /> Previous
          </button>
          <span className="pager__label">Page {currentPage} of {totalPages}</span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage() || productsQuery.isFetching}
          >
            Next <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <ProductFormModal
        open={formOpen}
        productId={editingId}
        categories={categoriesQuery.data?.data ?? []}
        onClose={closeForm}
        onSaved={onSaved}
      />

      <ViewProductModal
        productId={viewingId}
        onClose={() => setViewingId(null)}
        onEdit={(id) => {
          setViewingId(null);
          openEdit(id);
        }}
      />

      <DeleteProductModal
        product={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(product) => {
          setDeleting(null);
          setNotice({ kind: 'success', title: 'Product deleted', text: `“${product.name}” was removed.` });
        }}
      />
    </div>
  );
}
