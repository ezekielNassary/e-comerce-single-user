import { useQuery } from '@tanstack/react-query';
import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { FolderTree, Pencil, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { fetchCategories } from '@/api/catalog';
import type { Category } from '@/types';
import { formatDate, formatNumber } from '@/lib/format';
import { DataTable } from '@/components/ui/DataTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';

const columnHelper = createColumnHelper<Category>();

const columns = [
  columnHelper.accessor('name', {
    header: 'Category',
    size: 320,
    cell: (info) => (
      <div className="cell-stack">
        <strong>{info.getValue()}</strong>
        <span>{info.row.original.description ?? 'No description'}</span>
      </div>
    ),
  }),
  columnHelper.accessor('slug', {
    header: 'Slug',
    cell: (info) => <span className="mono">{info.getValue()}</span>,
  }),
  columnHelper.accessor('productCount', {
    header: 'Products',
    cell: (info) => (
      <span className="cell-soft">
        {formatNumber(info.row.original.publishedCount)} published / {formatNumber(info.getValue())} total
      </span>
    ),
  }),
  columnHelper.accessor('isActive', {
    header: 'Status',
    cell: (info) => (
      <Badge tone={info.getValue() ? 'success' : 'neutral'}>
        <span className="badge__dot" />
        {info.getValue() ? 'Active' : 'Hidden'}
      </Badge>
    ),
  }),
  columnHelper.accessor('createdAt', {
    header: 'Created',
    cell: (info) => <span className="cell-soft nowrap">{formatDate(info.getValue())}</span>,
  }),
  columnHelper.display({
    id: 'actions',
    header: '',
    cell: () => (
      <div className="row-actions">
        <button type="button" className="icon-btn icon-btn--sm" disabled title="Edit category — arrives with the CRUD step">
          <Pencil size={15} />
        </button>
        <button type="button" className="icon-btn icon-btn--sm icon-btn--danger" disabled title="Delete category — arrives with the CRUD step">
          <Trash2 size={15} />
        </button>
      </div>
    ),
  }),
];

export default function CategoriesPage() {
  const query = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(signal),
  });

  const table = useReactTable({
    data: query.data?.data ?? [],
    columns,
    enableSorting: false,
    getCoreRowModel: getCoreRowModel(),
  });

  const totalProducts = (query.data?.data ?? []).reduce((sum, category) => sum + category.productCount, 0);

  return (
    <div className="page">
      <PageHeader
        title="Categories"
        description="The catalogue is organised into these departments — counts update live from the API."
        actions={
          <button type="button" className="btn btn--primary" disabled title="Create category form — next step">
            <Plus size={16} /> Add category
          </button>
        }
      />

      {query.isError ? (
        <div className="alert alert--error">
          <TriangleAlert size={17} />
          <div>
            <strong>Could not load categories</strong>
            <span>{query.error.message}</span>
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
        emptyText="Run `npm run seed` in api/ to add starter categories."
      />

      <div className="table-footer">
        <span className="table-footer__info">
          {query.data ? `${formatNumber(query.data.data.length)} categories · ${formatNumber(totalProducts)} products assigned` : 'Loading categories…'}
        </span>
        <span className="table-footer__note"><FolderTree size={14} /> Categories with products cannot be deleted until they are reassigned</span>
      </div>
    </div>
  );
}
