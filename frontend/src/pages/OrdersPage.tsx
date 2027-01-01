import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createColumnHelper, getCoreRowModel, useReactTable,
  type PaginationState, type SortingState, type Updater,
} from '@tanstack/react-table';
import {
  CheckCircle2, ChevronLeft, ChevronRight, Eye, Loader2, RotateCcw, Search, TriangleAlert,
} from 'lucide-react';
import { fetchOrder, fetchOrders, updateOrder, type OrderParams } from '@/api/orders';
import type { Order, OrderStatus, PaymentStatus } from '@/types';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatDateTime, formatMoney, formatNumber } from '@/lib/format';
import { DataTable } from '@/components/ui/DataTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';

const PAGE_SIZES = [10, 20, 50];
const ORDER_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAYMENT_STATUSES: PaymentStatus[] = ['unpaid', 'paid', 'refunded'];

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending', confirmed: 'Confirmed', processing: 'Processing',
  shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled',
};
const PAYMENT_METHOD_LABELS: Record<Order['paymentMethod'], string> = {
  cod: 'Cash on delivery', mpesa: 'M-Pesa', airtel: 'Airtel Money', tigo: 'Tigo Pesa', card: 'Card / bank',
};
const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = { unpaid: 'Unpaid', paid: 'Paid', refunded: 'Refunded' };

const STATUS_TONE: Record<OrderStatus, 'warning' | 'info' | 'success' | 'danger'> = {
  pending: 'warning', confirmed: 'info', processing: 'info', shipped: 'info', delivered: 'success', cancelled: 'danger',
};
const PAY_TONE: Record<PaymentStatus, 'warning' | 'success' | 'neutral'> = { unpaid: 'warning', paid: 'success', refunded: 'neutral' };

const SORT_COLUMNS: Record<string, NonNullable<OrderParams['sort']>> = {
  orderNumber: 'order_number',
  total: 'total',
  status: 'status',
  createdAt: 'created_at',
};

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Something went wrong, please try again.';
}

/* ------------------------------ detail dialog ------------------------------ */

function OrderDetailModal({
  orderId, onClose, onUpdated,
}: {
  orderId: number | null;
  onClose: () => void;
  onUpdated: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const orderQuery = useQuery({
    queryKey: ['orders', 'detail', orderId],
    queryFn: ({ signal }) => fetchOrder(orderId as number, signal),
    enabled: orderId !== null,
    staleTime: 0,
  });

  const order = orderQuery.data?.data;
  const [status, setStatus] = useState<OrderStatus>('pending');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('unpaid');
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (order) {
      setStatus(order.status);
      setPaymentStatus(order.paymentStatus);
    }
  }, [order?.id, order?.status, order?.paymentStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  const mutation = useMutation({
    mutationFn: () => updateOrder(orderId as number, {
      status: status !== order?.status ? status : undefined,
      payment_status: paymentStatus !== order?.paymentStatus ? paymentStatus : undefined,
    }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      setSavedMessage(`Order ${result.data.orderNumber} is now “${STATUS_LABELS[result.data.status]}” · payment ${PAYMENT_STATUS_LABELS[result.data.paymentStatus].toLowerCase()}.`);
      onUpdated(`Order ${result.data.orderNumber} was updated.`);
    },
    onError: () => setSavedMessage(null),
  });

  if (orderId === null) return null;

  const changed = Boolean(order) && (status !== order?.status || paymentStatus !== order?.paymentStatus);
  const cancelling = Boolean(order) && status === 'cancelled' && order?.status !== 'cancelled';

  return (
    <Modal
      open
      size="lg"
      title={order ? `Order ${order.orderNumber}` : 'Order details'}
      subtitle={order ? `Placed ${formatDateTime(order.createdAt)} · ${order.itemCount} ${order.itemCount === 1 ? 'product' : 'products'} · ${order.unitsCount} ${order.unitsCount === 1 ? 'unit' : 'units'}` : undefined}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={mutation.isPending}>Close</button>
          {order ? (
            <button
              type="button"
              className="btn btn--primary"
              disabled={!changed || mutation.isPending || order.status === 'cancelled'}
              onClick={() => { setSavedMessage(null); mutation.mutate(); }}
              title={order.status === 'cancelled' ? 'Cancelled orders cannot be changed' : undefined}
            >
              {mutation.isPending ? <Loader2 size={15} className="spin" /> : null}
              {mutation.isPending ? 'Saving…' : 'Save status'}
            </button>
          ) : null}
        </>
      }
    >
      {orderQuery.isError ? (
        <div className="alert alert--error" role="alert">
          <TriangleAlert size={17} />
          <div><strong>Could not load the order</strong><span>{errorText(orderQuery.error)}</span></div>
        </div>
      ) : null}

      {orderQuery.isPending ? (
        <div className="modal__loading"><Loader2 size={16} className="spin" /> Loading order…</div>
      ) : null}

      {order ? (
        <>
          {savedMessage ? (
            <div className="alert alert--success" role="status">
              <CheckCircle2 size={17} />
              <div><strong>Order updated</strong><span>{savedMessage}</span></div>
            </div>
          ) : null}
          {mutation.isError ? (
            <div className="alert alert--error" role="alert">
              <TriangleAlert size={17} />
              <div><strong>Could not update the order</strong><span>{errorText(mutation.error)}</span></div>
            </div>
          ) : null}

          <div className="order-detail-grid">
            <section className="order-detail-block">
              <h4>Customer</h4>
              {order.customer ? (
                <>
                  <strong>{order.customer.name}</strong>
                  <span>{order.customer.email}</span>
                  <span>{order.customer.phone ?? 'No phone on account'}</span>
                </>
              ) : (
                <span>Account removed</span>
              )}
            </section>
            <section className="order-detail-block">
              <h4>Delivery</h4>
              <strong>{order.shipping.name} · {order.shipping.phone}</strong>
              <span>{order.shipping.address}, {order.shipping.city}</span>
              {order.shipping.email ? <span>{order.shipping.email}</span> : null}
              {order.shipping.notes ? <span>Note: {order.shipping.notes}</span> : null}
            </section>
          </div>

          <div className="order-status-row">
            <label className="form-row" htmlFor="order-status">
              <span>Fulfilment status</span>
              <select
                id="order-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as OrderStatus)}
                disabled={order.status === 'cancelled' || mutation.isPending}
              >
                {ORDER_STATUSES.map((value) => (
                  <option key={value} value={value}>{STATUS_LABELS[value]}</option>
                ))}
              </select>
            </label>
            <label className="form-row" htmlFor="order-payment">
              <span>Payment status</span>
              <select
                id="order-payment"
                value={paymentStatus}
                onChange={(event) => setPaymentStatus(event.target.value as PaymentStatus)}
                disabled={mutation.isPending}
              >
                {PAYMENT_STATUSES.map((value) => (
                  <option key={value} value={value}>{PAYMENT_STATUS_LABELS[value]}</option>
                ))}
              </select>
            </label>
            <div className="order-status-row__current">
              <span>Current</span>
              <div>
                <Badge tone={STATUS_TONE[order.status]}>{STATUS_LABELS[order.status]}</Badge>
                <Badge tone={PAY_TONE[order.paymentStatus]}>{PAYMENT_STATUS_LABELS[order.paymentStatus]}</Badge>
              </div>
            </div>
          </div>
          {cancelling ? (
            <p className="form-hint">Cancelling returns every item to stock and cannot be undone. Paid orders are marked refunded.</p>
          ) : null}
          {order.status === 'cancelled' ? (
            <p className="form-hint">This order is cancelled (stock was returned). Cancelled orders cannot be reopened.</p>
          ) : null}

          <div className="table-card order-items-card">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th className="num">Unit price</th>
                    <th className="num">Qty</th>
                    <th className="num">Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.name}</strong></td>
                      <td><span className="mono">{item.sku ?? '—'}</span></td>
                      <td className="num">{formatMoney(item.unitPrice)}</td>
                      <td className="num">{item.quantity}</td>
                      <td className="num"><strong>{formatMoney(item.lineTotal)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <dl className="order-totals">
            <div><dt>Subtotal</dt><dd>{formatMoney(order.subtotal)}</dd></div>
            <div><dt>Delivery</dt><dd>{order.shippingFee === 0 ? 'Free' : formatMoney(order.shippingFee)}</dd></div>
            <div className="order-totals__grand"><dt>Total</dt><dd>{formatMoney(order.total)}</dd></div>
            <div><dt>Payment method</dt><dd>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd></div>
          </dl>
        </>
      ) : null}
    </Modal>
  );
}

/* ---------------------------------- page ----------------------------------- */

export default function OrdersPage() {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [sorting, setSorting] = useState<SortingState>([{ id: 'createdAt', desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [viewingId, setViewingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return undefined;
    const id = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    setPagination((previous) => ({ ...previous, pageIndex: 0 }));
  }, [debouncedSearch, statusFilter]);

  const sortState = sorting[0];
  const sortKey = (sortState && SORT_COLUMNS[sortState.id]) || 'created_at';
  const order: 'asc' | 'desc' = sortState ? (sortState.desc ? 'desc' : 'asc') : 'desc';

  const ordersQuery = useQuery({
    queryKey: ['orders', 'list', pagination.pageIndex, pagination.pageSize, debouncedSearch, statusFilter, sortKey, order],
    queryFn: ({ signal }) => fetchOrders({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      search: debouncedSearch || undefined,
      status: statusFilter,
      sort: sortKey,
      order,
    }, signal),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (ordersQuery.isFetching) return;
    const meta = ordersQuery.data?.meta;
    if (meta && meta.page !== pagination.pageIndex + 1) {
      setPagination((previous) => ({ ...previous, pageIndex: meta.page - 1 }));
    }
  }, [ordersQuery.data, ordersQuery.isFetching, pagination.pageIndex]);

  const columnHelper = createColumnHelper<Order>();
  const columns = [
    columnHelper.accessor('orderNumber', {
      header: 'Order',
      size: 200,
      cell: (info) => (
        <div className="cell-stack">
          <strong className="mono">{info.getValue()}</strong>
          <span>{formatDateTime(info.row.original.createdAt)}</span>
        </div>
      ),
    }),
    columnHelper.accessor((row) => row.customer?.name ?? '—', {
      id: 'customer',
      header: 'Customer',
      size: 220,
      enableSorting: false,
      cell: (info) => (
        <div className="cell-stack">
          <strong>{info.getValue()}</strong>
          <span>{info.row.original.customer?.email ?? info.row.original.shipping.phone}</span>
        </div>
      ),
    }),
    columnHelper.accessor('unitsCount', {
      header: 'Items',
      size: 160,
      enableSorting: false,
      cell: (info) => (
        <span className="cell-soft nowrap">
          {formatNumber(info.row.original.itemCount)} {info.row.original.itemCount === 1 ? 'product' : 'products'} · {formatNumber(info.getValue())} {info.getValue() === 1 ? 'unit' : 'units'}
        </span>
      ),
    }),
    columnHelper.accessor('total', {
      header: 'Total',
      size: 135,
      cell: (info) => <strong className="nowrap">{formatMoney(info.getValue())}</strong>,
    }),
    columnHelper.accessor('paymentStatus', {
      header: 'Payment',
      size: 170,
      enableSorting: false,
      cell: (info) => (
        <div className="cell-stack">
          <span>{PAYMENT_METHOD_LABELS[info.row.original.paymentMethod]}</span>
          <Badge tone={PAY_TONE[info.getValue()]}>{PAYMENT_STATUS_LABELS[info.getValue()]}</Badge>
        </div>
      ),
    }),
    columnHelper.accessor('status', {
      header: 'Status',
      size: 110,
      cell: (info) => <Badge tone={STATUS_TONE[info.getValue()]}>{STATUS_LABELS[info.getValue()]}</Badge>,
    }),
    columnHelper.display({
      id: 'actions',
      header: '',
      size: 64,
      cell: (info) => (
        <div className="row-actions">
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            onClick={() => setViewingId(info.row.original.id)}
            title={`View order ${info.row.original.orderNumber}`}
            aria-label={`View order ${info.row.original.orderNumber}`}
          >
            <Eye size={15} />
          </button>
        </div>
      ),
    }),
  ];

  const table = useReactTable({
    data: ordersQuery.data?.data ?? [],
    columns,
    state: { sorting, pagination },
    manualPagination: true,
    manualSorting: true,
    pageCount: ordersQuery.data?.meta.totalPages ?? 0,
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

  const meta = ordersQuery.data?.meta;
  const total = meta?.total ?? 0;
  const currentPage = meta?.page ?? pagination.pageIndex + 1;
  const totalPages = meta?.totalPages ?? 1;
  const from = total > 0 ? (currentPage - 1) * pagination.pageSize + 1 : 0;
  const to = Math.min(total, currentPage * pagination.pageSize);
  const hasActiveFilters = Boolean(searchInput || statusFilter);

  return (
    <div className="page">
      <PageHeader
        title="Orders"
        description="Customer orders placed from the storefront — inspect items and delivery details, then move them through fulfilment."
      />

      {notice ? (
        <div className="alert alert--success" role="status">
          <CheckCircle2 size={17} />
          <div><strong>Order updated</strong><span>{notice}</span></div>
        </div>
      ) : null}

      <div className="toolbar">
        <div className="toolbar__search">
          <Search size={16} />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search order number, customer, phone…"
            aria-label="Search orders"
          />
        </div>
        <div className="toolbar__filters">
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as OrderStatus | '')}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((value) => (
              <option key={value} value={value}>{STATUS_LABELS[value]}</option>
            ))}
          </select>
          {hasActiveFilters ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => { setSearchInput(''); setStatusFilter(''); }}
            >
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

      {ordersQuery.isError ? (
        <div className="alert alert--error">
          <TriangleAlert size={17} />
          <div>
            <strong>Could not load orders</strong>
            <span>{errorText(ordersQuery.error)}</span>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => ordersQuery.refetch()}>Retry</button>
        </div>
      ) : null}

      <DataTable
        table={table}
        loading={ordersQuery.isPending}
        emptyTitle={hasActiveFilters ? 'No orders match your filters' : 'No orders yet'}
        emptyText={
          hasActiveFilters
            ? 'Try a different search term or reset the filters.'
            : 'Orders placed by customers on the storefront will appear here.'
        }
      />

      <div className="table-footer">
        <span className="table-footer__info">
          {ordersQuery.isPending
            ? 'Loading orders…'
            : total === 0
              ? 'No orders found'
              : `Showing ${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(total)} orders`}
        </span>
        <div className="pager">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage() || ordersQuery.isFetching}
          >
            <ChevronLeft size={15} /> Previous
          </button>
          <span className="pager__label">Page {currentPage} of {totalPages}</span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage() || ordersQuery.isFetching}
          >
            Next <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <OrderDetailModal
        orderId={viewingId}
        onClose={() => setViewingId(null)}
        onUpdated={(message) => setNotice(message)}
      />
    </div>
  );
}
