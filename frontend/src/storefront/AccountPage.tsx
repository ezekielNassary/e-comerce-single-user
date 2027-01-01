import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, LogOut, MapPin, Package, Phone, ShoppingBag, User } from 'lucide-react';
import { fetchCustomerMe, logoutCustomer } from '@/api/customerAuth';
import { fetchMyOrders } from '@/api/orders';
import { clearCustomerToken } from '@/lib/customerAuth';
import type { OrderStatus } from '@/types';
import { formatDateTime, formatMoney, ORDER_STATUS_LABELS } from './format';

const STATUS_TONE: Record<OrderStatus, string> = {
  pending: 'warning',
  confirmed: 'info',
  processing: 'info',
  shipped: 'info',
  delivered: 'success',
  cancelled: 'danger',
};

export default function AccountPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    document.title = 'My account — IKI Group';
  }, []);

  const meQuery = useQuery({
    queryKey: ['customer', 'me'],
    queryFn: ({ signal }) => fetchCustomerMe(signal),
    staleTime: 60_000,
  });
  const customer = meQuery.data?.user;

  const ordersQuery = useQuery({
    queryKey: ['customer', 'orders'],
    queryFn: ({ signal }) => fetchMyOrders(signal),
  });

  const signOut = () => {
    logoutCustomer().catch(() => undefined);
    clearCustomerToken();
    queryClient.removeQueries({ queryKey: ['customer'] });
    navigate('/', { replace: true });
  };

  const orders = ordersQuery.data?.data ?? [];

  return (
    <div className="container sf-page">
      <div className="sf-pagehead">
        <h1>My account</h1>
        <span>{customer ? `Signed in as ${customer.email}` : ' '}</span>
      </div>

      <div className="sf-account-layout">
        <aside className="sf-card sf-profile">
          <div className="sf-profile__head">
            <span className="sf-profile__avatar" aria-hidden="true">
              {(customer?.name ?? '?').split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')}
            </span>
            <div>
              <strong>{customer?.name ?? '…'}</strong>
              <span>IKI Group customer</span>
            </div>
          </div>
          <ul className="sf-profile__list">
            <li><User size={15} /> <span>{customer?.name ?? '—'}</span></li>
            <li><ShoppingBag size={15} /> <span>{customer?.email ?? '—'}</span></li>
            <li><Phone size={15} /> <span>{customer?.phone ?? 'No phone saved'}</span></li>
            {customer ? <li><MapPin size={15} /> <span>Member since {new Date(customer.createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</span></li> : null}
          </ul>
          <button type="button" className="btn btn--ghost sf-profile__logout" onClick={signOut}>
            <LogOut size={15} /> Sign out
          </button>
        </aside>

        <section className="sf-orders">
          <div className="sf-orders__head">
            <h2>My orders</h2>
            <span>{ordersQuery.data ? `${ordersQuery.data.meta.total} ${ordersQuery.data.meta.total === 1 ? 'order' : 'orders'}` : 'Loading…'}</span>
          </div>

          {ordersQuery.isError ? (
            <div className="sf-empty-card">
              <span className="sf-empty-card__icon"><Package size={28} /></span>
              <h2>Could not load your orders</h2>
              <p>{ordersQuery.error instanceof Error ? ordersQuery.error.message : 'Please try again.'}</p>
              <button type="button" className="btn btn--primary" onClick={() => ordersQuery.refetch()}>Try again</button>
            </div>
          ) : null}

          {ordersQuery.isPending ? <div className="sf-state">Loading your orders…</div> : null}

          {!ordersQuery.isPending && !ordersQuery.isError && orders.length === 0 ? (
            <div className="sf-empty-card">
              <span className="sf-empty-card__icon"><Package size={28} /></span>
              <h2>No orders yet</h2>
              <p>When you place your first order it will appear here with live status updates.</p>
              <Link to="/" className="btn btn--primary btn--lg">Start shopping <ArrowRight size={16} /></Link>
            </div>
          ) : null}

          <div className="sf-order-list">
            {orders.map((order) => (
              <article key={order.id} className="sf-order-card">
                <div className="sf-order-card__main">
                  <div className="sf-order-card__top">
                    <strong>{order.orderNumber}</strong>
                    <span className={`sf-status sf-status--${STATUS_TONE[order.status]}`}>{ORDER_STATUS_LABELS[order.status]}</span>
                  </div>
                  <span className="sf-order-card__date">{formatDateTime(order.createdAt)}</span>
                  <span className="sf-order-card__items">
                    {order.itemCount} {order.itemCount === 1 ? 'product' : 'products'} · {order.unitsCount} {order.unitsCount === 1 ? 'unit' : 'units'}
                    {order.items.length ? ` — ${order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}` : ''}
                  </span>
                </div>
                <div className="sf-order-card__side">
                  <strong>{formatMoney(order.total)}</strong>
                  <Link to={`/account/orders/${order.id}`} className="btn btn--primary btn--sm">
                    View order <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
