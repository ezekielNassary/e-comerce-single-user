import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { CheckCircle2, Eye, FolderTree, Loader2, Pencil, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  createCategory, deleteCategory, fetchCategories, updateCategory,
} from '@/api/catalog';
import { ApiError } from '@/api/http';
import type { Category, CategoryInput } from '@/types';
import { formatDate, formatNumber } from '@/lib/format';
import { DataTable } from '@/components/ui/DataTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';

type Row = Category & { depth: 0 | 1 };

interface FormState {
  name: string;
  slug: string;
  parentId: string;
  description: string;
  sortOrder: string;
  isActive: boolean;
}

const EMPTY_FORM: FormState = { name: '', slug: '', parentId: '', description: '', sortOrder: '0', isActive: true };

function slugifyPreview(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 90);
}

function toForm(category: Category): FormState {
  return {
    name: category.name,
    slug: category.slug,
    parentId: category.parentId ? String(category.parentId) : '',
    description: category.description ?? '',
    sortOrder: String(category.sortOrder),
    isActive: category.isActive,
  };
}

function errorText(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) return error.message;
  return 'Something went wrong, please try again.';
}

/* -------------------------------------------------------------------------- */
/*                              Create / edit form                            */
/* -------------------------------------------------------------------------- */

function CategoryFormModal({
  open, editing, categories, onClose, onSaved,
}: {
  open: boolean;
  editing: Category | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (category: Category, wasEdit: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(editing ? toForm(editing) : EMPTY_FORM);
    setSlugTouched(Boolean(editing));
  }, [open, editing]);

  const parents = useMemo(
    () => categories
      .filter((category) => category.parentId === null && category.id !== editing?.id)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [categories, editing],
  );

  const editingHasChildren = useMemo(
    () => (editing ? categories.some((category) => category.parentId === editing.id) : false),
    [categories, editing],
  );

  const mutation = useMutation({
    mutationFn: (payload: CategoryInput) => (editing ? updateCategory(editing.id, payload) : createCategory(payload)),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['storefront'] });
      onSaved(result.data, Boolean(editing));
    },
  });

  const update = (patch: Partial<FormState>) => setForm((previous) => ({ ...previous, ...patch }));

  const onNameChange = (value: string) => {
    if (editing) {
      update({ name: value });
      return;
    }
    setForm((previous) => ({
      ...previous,
      name: value,
      slug: slugTouched ? previous.slug : slugifyPreview(value),
    }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = form.name.trim();
    if (name.length < 2 || mutation.isPending) return;

    const payload: CategoryInput = {
      name,
      parent_id: form.parentId ? Number(form.parentId) : null,
      description: form.description.trim() || null,
      sort_order: Number.parseInt(form.sortOrder, 10) || 0,
      is_active: form.isActive,
    };
    const slug = form.slug.trim();
    if (slug && (editing || slugTouched)) payload.slug = slug;

    mutation.mutate(payload);
  };

  const title = editing ? `Edit “${editing.name}”` : 'Add category';
  const subtitle = editing
    ? 'Update the name, placement, visibility or ordering. Changes reach the storefront right away.'
    : 'Create a department (no parent) or a subcategory under an existing department.';

  return (
    <Modal
      open={open}
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </button>
          <button type="submit" form="category-form" className="btn btn--primary" disabled={mutation.isPending || form.name.trim().length < 2}>
            {mutation.isPending ? <Loader2 size={15} className="spin" /> : null}
            {mutation.isPending ? 'Saving…' : editing ? 'Save changes' : 'Create category'}
          </button>
        </>
      }
    >
      {mutation.isError ? (
        <div className="alert alert--error" role="alert">
          <TriangleAlert size={17} />
          <div>
            <strong>Could not save the category</strong>
            <span>{errorText(mutation.error)}</span>
          </div>
        </div>
      ) : null}

      <form id="category-form" className="form-grid" onSubmit={submit} noValidate>
        <label className="form-row" htmlFor="cat-name">
          <span>Name <em>*</em></span>
          <input
            id="cat-name"
            name="name"
            value={form.name}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="e.g. Refrigerators & Freezers"
            maxLength={120}
            autoFocus
            required
          />
        </label>

        <label className="form-row" htmlFor="cat-slug">
          <span>Slug <small>{editing ? 'used in API filters' : 'leave the suggestion to auto-generate'}</small></span>
          <input
            id="cat-slug"
            name="slug"
            value={form.slug}
            onChange={(event) => {
              setSlugTouched(true);
              update({ slug: event.target.value.toLowerCase() });
            }}
            placeholder="refrigerators-freezers"
            maxLength={90}
            spellCheck={false}
            className="mono"
          />
        </label>

        <label className="form-row" htmlFor="cat-parent">
          <span>Parent category</span>
          <select
            id="cat-parent"
            name="parent_id"
            value={form.parentId}
            onChange={(event) => update({ parentId: event.target.value })}
            disabled={editingHasChildren}
          >
            <option value="">None — top-level department</option>
            {parents.map((parent) => (
              <option key={parent.id} value={parent.id}>{parent.name}</option>
            ))}
          </select>
          {editingHasChildren ? (
            <span className="form-hint">This department has subcategories, so it stays top-level.</span>
          ) : (
            <span className="form-hint">Two levels max: departments at the top, subcategories underneath.</span>
          )}
        </label>

        <div className="form-grid-2">
          <label className="form-row" htmlFor="cat-sort">
            <span>Sort order <small>lower comes first</small></span>
            <input
              id="cat-sort"
              name="sort_order"
              type="number"
              min={0}
              max={9999}
              value={form.sortOrder}
              onChange={(event) => update({ sortOrder: event.target.value })}
            />
          </label>
          <label className="form-check" htmlFor="cat-active">
            <input
              id="cat-active"
              name="is_active"
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => update({ isActive: event.target.checked })}
            />
            <span>
              <strong>Active</strong>
              <small>Visible in the storefront</small>
            </span>
          </label>
        </div>

        <label className="form-row" htmlFor="cat-desc">
          <span>Description <small>optional · shown in the admin table</small></span>
          <textarea
            id="cat-desc"
            name="description"
            rows={3}
            maxLength={500}
            value={form.description}
            onChange={(event) => update({ description: event.target.value })}
            placeholder="What belongs in this category?"
          />
        </label>
      </form>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Delete dialog                               */
/* -------------------------------------------------------------------------- */

function DeleteCategoryModal({
  category, childCount, onClose, onDeleted,
}: {
  category: Category | null;
  childCount: number;
  onClose: () => void;
  onDeleted: (category: Category) => void;
}) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (id: number) => deleteCategory(id),
    onSuccess: (_result, _id) => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['storefront'] });
      if (category) onDeleted(category);
    },
  });

  useEffect(() => {
    if (category) mutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  if (!category) return null;

  const blocked = category.productCount > 0
    ? `“${category.name}” still has ${category.productCount} ${category.productCount === 1 ? 'product' : 'products'} assigned. Move or delete them first.`
    : childCount > 0
      ? `“${category.name}” has ${childCount} ${childCount === 1 ? 'subcategory' : 'subcategories'}. Delete them first.`
      : null;

  return (
    <Modal
      open
      size="sm"
      title="Delete category"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger"
            disabled={Boolean(blocked) || mutation.isPending}
            onClick={() => mutation.mutate(category.id)}
          >
            {mutation.isPending ? <Loader2 size={15} className="spin" /> : <Trash2 size={15} />}
            {mutation.isPending ? 'Deleting…' : 'Delete category'}
          </button>
        </>
      }
    >
      {blocked ? (
        <div className="alert alert--error" role="alert">
          <TriangleAlert size={17} />
          <div>
            <strong>Cannot delete this category yet</strong>
            <span>{blocked}</span>
          </div>
        </div>
      ) : (
        <p className="modal__text">
          Delete <strong>{category.name}</strong>? It will be removed from the admin and from the storefront
          menus immediately. This cannot be undone.
        </p>
      )}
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

/* -------------------------------------------------------------------------- */
/*                                   Page                                     */
/* -------------------------------------------------------------------------- */

export default function CategoriesPage() {
  const query = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(signal),
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [notice, setNotice] = useState<{ title: string; text: string } | null>(null);

  useEffect(() => {
    if (!notice) return undefined;
    const id = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(id);
  }, [notice]);

  const all = useMemo(() => query.data?.data ?? [], [query.data]);

  const ordered = useMemo<Row[]>(() => {
    const byOrder = (a: Category, b: Category) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);
    const roots = all.filter((category) => category.parentId === null).sort(byOrder);
    const children = all.filter((category) => category.parentId !== null).sort(byOrder);
    const rows: Row[] = [];
    roots.forEach((root) => {
      rows.push({ ...root, depth: 0 });
      children.filter((child) => child.parentId === root.id).forEach((child) => rows.push({ ...child, depth: 1 }));
    });
    // Safety net: children whose parent is missing should still be visible.
    const seen = new Set(rows.map((row) => row.id));
    children.filter((child) => !seen.has(child.id)).forEach((child) => rows.push({ ...child, depth: 1 }));
    return rows;
  }, [all]);

  const nameById = useMemo(() => new Map(all.map((category) => [category.id, category.name])), [all]);
  const childCount = (id: number) => all.filter((category) => category.parentId === id).length;

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (category: Category) => {
    setEditing(category);
    setFormOpen(true);
  };

  const columnHelper = createColumnHelper<Row>();
  const columns = useMemo(() => [
    columnHelper.accessor('name', {
      header: 'Category',
      size: 340,
      cell: (info) => {
        const row = info.row.original;
        return (
          <div className="cell-stack">
            <strong className={row.depth ? 'cat-row__child' : 'cat-row__root'}>
              {row.depth ? <span aria-hidden="true">↳ </span> : null}
              {info.getValue()}
            </strong>
            <span>{row.description || (row.depth ? 'Subcategory' : 'Department')}</span>
          </div>
        );
      },
    }),
    columnHelper.accessor('parentId', {
      header: 'Parent',
      size: 170,
      cell: (info) => {
        const parentId = info.getValue();
        return (
          <span className="cell-soft">
            {parentId ? nameById.get(parentId) ?? '—' : <Badge tone="info">Department</Badge>}
          </span>
        );
      },
    }),
    columnHelper.accessor('slug', {
      header: 'Slug',
      size: 190,
      cell: (info) => <span className="mono cell-soft">{info.getValue()}</span>,
    }),
    columnHelper.accessor('productCount', {
      header: 'Products',
      size: 210,
      cell: (info) => {
        const row = info.row.original;
        return (
          <Link
            className="cat-products-link"
            to={`/admin/products?category=${row.id}`}
            title={`View products in ${row.name}`}
            aria-label={`View products in ${row.name}`}
          >
            <Eye size={14} />
            <span>{formatNumber(row.publishedCount)} published / {formatNumber(row.productCount)} total</span>
          </Link>
        );
      },
    }),
    columnHelper.accessor('isActive', {
      header: 'Status',
      size: 110,
      cell: (info) => (
        <Badge tone={info.getValue() ? 'success' : 'neutral'}>
          <span className="badge__dot" />
          {info.getValue() ? 'Active' : 'Hidden'}
        </Badge>
      ),
    }),
    columnHelper.accessor('sortOrder', {
      header: 'Sort',
      size: 70,
      cell: (info) => <span className="cell-soft">{info.getValue()}</span>,
    }),
    columnHelper.accessor('createdAt', {
      header: 'Created',
      size: 120,
      cell: (info) => <span className="cell-soft nowrap">{formatDate(info.getValue())}</span>,
    }),
    columnHelper.display({
      id: 'actions',
      header: '',
      size: 96,
      cell: (info) => {
        const row = info.row.original;
        return (
          <div className="row-actions">
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              onClick={() => openEdit(row)}
              title={`Edit ${row.name}`}
              aria-label={`Edit ${row.name}`}
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--sm icon-btn--danger"
              onClick={() => setDeleting(row)}
              title={`Delete ${row.name}`}
              aria-label={`Delete ${row.name}`}
            >
              <Trash2 size={15} />
            </button>
          </div>
        );
      },
    }),
  ], [columnHelper, nameById]);

  const table = useReactTable({
    data: ordered,
    columns,
    enableSorting: false,
    getCoreRowModel: getCoreRowModel(),
  });

  const totalProducts = all.reduce((sum, category) => sum + category.productCount, 0);
  const departments = all.filter((category) => category.parentId === null).length;
  const subcategories = all.length - departments;

  return (
    <div className="page">
      <PageHeader
        title="Categories"
        description="Departments and subcategories that power the storefront menu. Create, edit, reorder or hide them — changes show up live."
        actions={
          <button type="button" className="btn btn--primary" onClick={openCreate}>
            <Plus size={16} /> Add category
          </button>
        }
      />

      {notice ? (
        <div className="alert alert--success" role="status">
          <CheckCircle2 size={17} />
          <div>
            <strong>{notice.title}</strong>
            <span>{notice.text}</span>
          </div>
        </div>
      ) : null}

      {query.isError ? (
        <div className="alert alert--error">
          <TriangleAlert size={17} />
          <div>
            <strong>Could not load categories</strong>
            <span>{errorText(query.error)}</span>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => query.refetch()}>
            Retry
          </button>
        </div>
      ) : null}

      <DataTable
        table={table}
        loading={query.isPending}
        emptyTitle="No categories yet"
        emptyText="Use “Add category” to create your first department."
      />

      <div className="table-footer">
        <span className="table-footer__info">
          {query.data
            ? `${formatNumber(all.length)} categories (${departments} departments · ${subcategories} subcategories) · ${formatNumber(totalProducts)} products assigned`
            : 'Loading categories…'}
        </span>
        <span className="table-footer__note">
          <FolderTree size={14} /> Categories with products or subcategories cannot be deleted until they are reassigned
        </span>
      </div>

      <CategoryFormModal
        open={formOpen}
        editing={editing}
        categories={all}
        onClose={() => setFormOpen(false)}
        onSaved={(category, wasEdit) => {
          setFormOpen(false);
          setEditing(null);
          setNotice({
            title: 'Category saved',
            text: wasEdit
              ? `“${category.name}” was updated.`
              : `“${category.name}” was created as ${category.parentId ? 'a subcategory' : 'a department'}.`,
          });
        }}
      />

      <DeleteCategoryModal
        category={deleting}
        childCount={deleting ? childCount(deleting.id) : 0}
        onClose={() => setDeleting(null)}
        onDeleted={(category) => {
          setDeleting(null);
          setNotice({ title: 'Category deleted', text: `“${category.name}” was removed.` });
        }}
      />
    </div>
  );
}
