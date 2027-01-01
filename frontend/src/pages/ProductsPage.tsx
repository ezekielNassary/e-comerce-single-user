import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  createColumnHelper,
  getCoreRowModel,
  useReactTable,
  type PaginationState,
  type SortingState,
  type Updater,
} from '@tanstack/react-table';
import { ChevronLeft, ChevronRight, Package, Pencil, Plus, RotateCcw, Search, Trash2, TriangleAlert } from 'lucide-react';
import { fetchCategories, fetchProducts, type ProductSortKey } from '@/api/catalog';
import type { Product } from '@/types';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';
import { DataTable } from '@/components/ui/DataTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/Badge';

const columnHelper = createColumnHelper<Product>();

const SORT_COLUMNS: Record<string, ProductSortKey> = {
  name: 'name',
  price: 'price',
  stock: 'stock',
  status: 'status',
  createdAt: 'created_at',
};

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
    cell: () => (
      <div className="row-actions">
        <button type="button" className="icon-btn icon-btn--sm" disabled title="Edit product — arrives with the CRUD step">
          <Pencil size={15} />
        </button>
        <button type="button" className="icon-btn icon-btn--sm icon-btn--danger" disabled title="Delete product — arrives with the CRUD step">
          <Trash2 size={15} />
        </button>
      </div>
    ),
  }),
];

const PAGE_SIZES = [10, 20, 50];

export default function ProductsPage() {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState<'' | 'published' | 'draft'>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sorting, setSorting] = useState<SortingState>([{ id: 'createdAt', desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });

  useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }, [debouncedSearch, statusFilter, categoryFilter]);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(signal),
  });

  const sortState = sorting[0];
  const sortKey: ProductSortKey = (sortState && SORT_COLUMNS[sortState.id]) || 'created_at';
  const order: 'asc' | 'desc' = sortState ? (sortState.desc ? 'desc' : 'asc') : 'desc';
  const categoryId = categoryFilter ? Number(categoryFilter) : null;

  const productsQuery = useQuery({
    queryKey: ['products', 'list', pagination.pageIndex, pagination.pageSize, debouncedSearch, statusFilter, categoryId, sortKey, order],
    queryFn: ({ signal }) =>
      fetchProducts(
        {
          page: pagination.pageIndex + 1,
          limit: pagination.pageSize,
          search: debouncedSearch || undefined,
          status: statusFilter,
          categoryId,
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
  const hasActiveFilters = Boolean(searchInput || statusFilter || categoryFilter);

  const resetFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setCategoryFilter('');
  };

  return (
    <div className="page">
      <PageHeader
        title="Products"
        description="Server-side pagination, search and sorting with TanStack Query + TanStack Table."
        actions={
          <button type="button" className="btn btn--primary" disabled title="Create product form — next step (multi-image upload, publish)">
            <Plus size={16} /> Add product
          </button>
        }
      />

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
                {category.name}
              </option>
            ))}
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
            : 'Run `npm run seed` in api/ to add starter demo data, or create products in the next step.'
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
    </div>
  );
}
