import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  createColumnHelper, getCoreRowModel, useReactTable,
  type PaginationState, type SortingState, type Updater,
} from '@tanstack/react-table';
import { ChevronLeft, ChevronRight, Eye, Loader2, RotateCcw, Search, TriangleAlert } from 'lucide-react';
import { fetchCustomer, fetchCustomers, type CustomerParams } from '@/api/customers';
import type { CustomerRow, OrderStatus } from '@/types';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatDate, formatDateTime, formatMoney, formatNumber } from '@/lib/format';
import { DataTable } from '@/components/ui/DataTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';

const PAGE_SIZES = [10, 20, 50];

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending', confirmed: 'Confirmed', processing: 'Processing',
  shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled',
};
const STATUS_TONE: Record<OrderStatus, 'warning' | 'info' | 'success' | 'danger'> = {
  pending: 'warning', confirmed: 'info', processing: 'info', shipped: 'info', delivered: 'success', cancelled: 'danger',
};

const SORT_COLUMNS: Record<string, NonNullable<CustomerParams['sort']>> = {
  name: 'name',
  ordersCount: 'orders_count',
  totalSpent: 'total_spent',
  createdAt: 'created_at',
};

function CustomerDetailModal({ customerId, onClose }: { customerId: number | null; onClose: () => void }) {
  const query = useQuery({
    queryKey: ['customers', 'detail', customerId],
    queryFn: ({ signal }) => fetchCustomer(customerId as number, signal),
    enabled: customerId !== null,
  });
  if (customerId === null) return null;
  const customer = query.data?.data;

  return (
    <Modal
      open
      size="lg"
      title={customer ? customer.name : 'Customer'}
      subtitle={customer ? `Customer since ${formatDate(customer.createdAt)}` : undefined}
      onClose={onClose}
      footer={<button type="button" className="btn btn--ghost" onClick={onClose}>Close</button>}
    >
      {query.isError ? (
        <div className="alert alert--error" role="alert">
          <TriangleAlert size={17} />
          <div>
            <strong>Could not load the customer</strong>
            <span>{query.error instanceof Error ? query.error.message : 'Please try again.'}</span>
          </div>
        </div>
      ) : null}
      {query.isPending ? (
        <div className="modal__loading"><Loader2 size={16} className="spin" /> Loading customer…</div>
      ) : null}
      {customer ? (
        <>
          <div className="order-detail-grid">
            <section className="order-detail-block">
              <h4>Contact</h4>
              <strong>{customer.name}</strong>
              <span>{customer.email}</span>
              <span>{customer.phone ?? 'No phone saved'}</span>
            </section>
            <section className="order-detail-block">
              <h4>Activity</h4>
              <strong>{formatNumber(customer.ordersCount)} {customer.ordersCount === 1 ? 'order' : 'orders'}</strong>
              <span>{formatMoney(customer.totalSpent)} spent (excluding cancelled)</span>
              <span>{customer.lastOrderAt ? `Last order ${formatDateTime(customer.lastOrderAt)}` : 'No orders yet'}</span>
            </section>
          </div>

          <div className="card__head" style={{ marginTop: 4 }}>
            <div>
              <h3>Recent orders</h3>
              <p>Newest first — up to 20 shown.</p>
            </div>
          </div>
          {customer.orders.length === 0 ? (
            <p className="form-hint">This customer has not placed an order yet.</p>
          ) : (
            <div className="customer-orders">
              {customer.orders.map((order) => (
                <div key={order.id} className="customer-order-row">
                  <div>
                    <strong className="mono">{order.orderNumber}</strong>
                    <span>{formatDateTime(order.createdAt)} · {order.itemCount} {order.itemCount === 1 ? 'product' : 'products'}</span>
                  </div>
                  <Badge tone={STATUS_TONE[order.status]}>{STATUS_LABELS[order.status]}</Badge>
                  <strong className="nowrap">{formatMoney(order.total)}</strong>
                </div>
              ))}
            </div>
          )}
        </>
      ) : null}
    </Modal>
  );
}

export default function CustomersPage() {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'createdAt', desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [viewingId, setViewingId] = useState<number | null>(null);

  useEffect(() => {
    setPagination((previous) => ({ ...previous, pageIndex: 0 }));
  }, [debouncedSearch]);

  const sortState = sorting[0];
  const sortKey = (sortState && SORT_COLUMNS[sortState.id]) || 'created_at';
  const order: 'asc' | 'desc' = sortState ? (sortState.desc ? 'desc' : 'asc') : 'desc';

  const customersQuery = useQuery({
    queryKey: ['customers', 'list', pagination.pageIndex, pagination.pageSize, debouncedSearch, sortKey, order],
    queryFn: ({ signal }) => fetchCustomers({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      search: debouncedSearch || undefined,
      sort: sortKey,
      order,
    }, signal),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (customersQuery.isFetching) return;
    const meta = customersQuery.data?.meta;
    if (meta && meta.page !== pagination.pageIndex + 1) {
      setPagination((previous) => ({ ...previous, pageIndex: meta.page - 1 }));
    }
  }, [customersQuery.data, customersQuery.isFetching, pagination.pageIndex]);

  const columnHelper = createColumnHelper<CustomerRow>();
  const columns = [
    columnHelper.accessor('name', {
      header: 'Customer',
      size: 300,
      cell: (info) => (
        <div className="product-cell">
          <span className="product-thumb product-thumb--avatar" aria-hidden="true">
            {info.getValue().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')}
          </span>
          <div className="product-cell__text">
            <strong>{info.getValue()}</strong>
            <span>{info.row.original.email}</span>
          </div>
        </div>
      ),
    }),
    columnHelper.accessor('phone', {
      header: 'Phone',
      enableSorting: false,
      cell: (info) => <span className="cell-soft nowrap">{info.getValue() ?? '—'}</span>,
    }),
    columnHelper.accessor('ordersCount', {
      header: 'Orders',
      cell: (info) => <span className="stock">{formatNumber(info.getValue())}</span>,
    }),
    columnHelper.accessor('totalSpent', {
      header: 'Total spent',
      cell: (info) => <strong className="nowrap">{formatMoney(info.getValue())}</strong>,
    }),
    columnHelper.accessor('lastOrderAt', {
      header: 'Last order',
      enableSorting: false,
      cell: (info) => <span className="cell-soft nowrap">{info.getValue() ? formatDate(info.getValue()) : '—'}</span>,
    }),
    columnHelper.accessor('createdAt', {
      id: 'createdAt',
      header: 'Joined',
      cell: (info) => <span className="cell-soft nowrap">{formatDate(info.getValue())}</span>,
    }),
    columnHelper.display({
      id: 'actions',
      header: '',
      size: 70,
      cell: (info) => (
        <div className="row-actions">
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            onClick={() => setViewingId(info.row.original.id)}
            title={`View ${info.row.original.name}`}
            aria-label={`View ${info.row.original.name}`}
          >
            <Eye size={15} />
          </button>
        </div>
      ),
    }),
  ];

  const table = useReactTable({
    data: customersQuery.data?.data ?? [],
    columns,
    state: { sorting, pagination },
    manualPagination: true,
    manualSorting: true,
    pageCount: customersQuery.data?.meta.totalPages ?? 0,
    enableMultiSort: false,
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: (updater: Updater<SortingState>) => {
      setSorting((previous) => (typeof updater === 'function' ? updater(previous) : updater));
      setPagination((previous) => ({ ...previous, pageIndex: 0 }));
    },
    onPaginationChange: (updater: Updater<PaginationState>) => {
      setPagination((previous) => (typeof updater === 'function' ? updater(previous) : updater));
    },
  });

  const meta = customersQuery.data?.meta;
  const total = meta?.total ?? 0;
  const currentPage = meta?.page ?? pagination.pageIndex + 1;
  const totalPages = meta?.totalPages ?? 1;
  const from = total > 0 ? (currentPage - 1) * pagination.pageSize + 1 : 0;
  const to = Math.min(total, currentPage * pagination.pageSize);

  return (
    <div className="page">
      <PageHeader
        title="Customers"
        description="Everyone who created a storefront account — orders, spend and contact details come straight from the customer accounts."
      />

      <div className="toolbar">
        <div className="toolbar__search">
          <Search size={16} />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name, email or phone…"
            aria-label="Search customers"
          />
        </div>
        <div className="toolbar__filters">
          {searchInput ? (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSearchInput('')}>
              <RotateCcw size={14} /> Reset
            </button>
          ) : null}
        </div>
        <div className="toolbar__spacer" />
        <label className="toolbar__pagesize">
          <span>Rows</span>
          <select
            value={pagination.pageSize}
            onChange={(event) => setPagination({ pageIndex: 0, pageSize: Number(event.target.value) })}
            aria-label="Rows per page"
          >
            {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </div>

      {customersQuery.isError ? (
        <div className="alert alert--error">
          <TriangleAlert size={17} />
          <div>
            <strong>Could not load customers</strong>
            <span>{customersQuery.error instanceof Error ? customersQuery.error.message : 'Please try again.'}</span>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => customersQuery.refetch()}>Retry</button>
        </div>
      ) : null}

      <DataTable
        table={table}
        loading={customersQuery.isPending}
        emptyTitle={searchInput ? 'No customers match your search' : 'No customers yet'}
        emptyText={
          searchInput
            ? 'Try a different name, email or phone number.'
            : 'Customers appear here as soon as they create an account on the storefront.'
        }
      />

      <div className="table-footer">
        <span className="table-footer__info">
          {customersQuery.isPending
            ? 'Loading customers…'
            : total === 0
              ? 'No customers found'
              : `Showing ${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(total)} customers`}
        </span>
        <div className="pager">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage() || customersQuery.isFetching}
          >
            <ChevronLeft size={15} /> Previous
          </button>
          <span className="pager__label">Page {currentPage} of {totalPages}</span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage() || customersQuery.isFetching}
          >
            Next <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <CustomerDetailModal customerId={viewingId} onClose={() => setViewingId(null)} />
    </div>
  );
}
