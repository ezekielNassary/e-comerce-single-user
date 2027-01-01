import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, CircleAlert, CreditCard, MapPin, Package, Truck } from 'lucide-react';
import { fetchMyOrder } from '@/api/orders';
import type { OrderStatus } from '@/types';
import {
  formatDateTime, formatMoney, ORDER_STATUS_LABELS, ORDER_STATUS_STEPS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS,
} from './format';

const STATUS_TONE: Record<OrderStatus, string> = {
  pending: 'warning',
  confirmed: 'info',
  processing: 'info',
  shipped: 'info',
  delivered: 'success',
  cancelled: 'danger',
};

export default function OrderDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const orderId = Number(id);
  const justPlaced = searchParams.get('placed') === '1';

  useEffect(() => {
    document.title = 'Order details — IKI Group';
  }, []);

  const orderQuery = useQuery({
    queryKey: ['customer', 'order', orderId],
    queryFn: ({ signal }) => fetchMyOrder(orderId, signal),
    enabled: Number.isFinite(orderId) && orderId > 0,
    retry: false,
  });

  const order = orderQuery.data?.data;

  if (orderQuery.isPending) {
    return (
      <div className="container sf-page">
        <div className="sf-state">Loading your order…</div>
      </div>
    );
  }

  if (orderQuery.isError || !order) {
    return (
      <div className="container sf-page">
        <div className="sf-empty-card">
          <span className="sf-empty-card__icon"><CircleAlert size={28} /></span>
          <h2>Order not found</h2>
          <p>{orderQuery.error instanceof Error ? orderQuery.error.message : 'This order is not available on your account.'}</p>
          <Link to="/account" className="btn btn--primary btn--lg"><ArrowLeft size={16} /> Back to my account</Link>
        </div>
      </div>
    );
  }

  const currentStep = ORDER_STATUS_STEPS.indexOf(order.status);
  const cancelled = order.status === 'cancelled';

  return (
    <div className="container sf-page">
      <Link to="/account" className="sf-backlink"><ArrowLeft size={15} /> Back to my account</Link>

      {justPlaced ? (
        <div className="sf-placed-banner" role="status">
          <CheckCircle2 size={22} />
          <div>
            <strong>Thank you — your order has been placed!</strong>
            <span>We will contact you on {order.shipping.phone} to confirm delivery and payment.</span>
          </div>
        </div>
      ) : null}

      <div className="sf-order-head">
        <div>
          <h1>Order {order.orderNumber}</h1>
          <span>Placed {formatDateTime(order.createdAt)}</span>
        </div>
        <span className={`sf-status sf-status--${STATUS_TONE[order.status]}`}>{ORDER_STATUS_LABELS[order.status]}</span>
      </div>

      {cancelled ? (
        <div className="sf-alert sf-alert--error sf-alert--wide">
          <CircleAlert size={18} />
          <div>
            <strong>This order was cancelled</strong>
            <span>If you still need the items, please place a new order or contact support.</span>
          </div>
        </div>
      ) : (
        <div className="sf-timeline" aria-label="Order progress">
          {ORDER_STATUS_STEPS.map((step, index) => (
            <div key={step} className={`sf-timeline__step ${index <= currentStep ? 'is-done' : ''} ${index === currentStep ? 'is-current' : ''}`}>
              <span className="sf-timeline__dot">{index < currentStep ? '✓' : index + 1}</span>
              <span className="sf-timeline__label">{ORDER_STATUS_LABELS[step]}</span>
            </div>
          ))}
        </div>
      )}

      <div className="sf-order-layout">
        <section className="sf-card">
          <h2><Package size={18} /> Items ({order.itemCount})</h2>
          <div className="sf-order-items">
            {order.items.map((item) => (
              <div key={item.id} className="sf-order-item">
                <div className="sf-order-item__info">
                  <strong>{item.name}</strong>
                  <span>{formatMoney(item.unitPrice)} × {item.quantity}</span>
                </div>
                <strong>{formatMoney(item.lineTotal)}</strong>
              </div>
            ))}
          </div>
          <dl className="sf-totals">
            <div><dt>Subtotal</dt><dd>{formatMoney(order.subtotal)}</dd></div>
            <div><dt>Delivery</dt><dd>{order.shippingFee === 0 ? 'FREE' : formatMoney(order.shippingFee)}</dd></div>
            <div className="sf-totals__grand"><dt>Total</dt><dd>{formatMoney(order.total)}</dd></div>
          </dl>
        </section>

        <aside className="sf-order-side">
          <section className="sf-card">
            <h2><MapPin size={18} /> Delivery address</h2>
            <div className="sf-address">
              <strong>{order.shipping.name}</strong>
              <span>{order.shipping.address}</span>
              <span>{order.shipping.city}</span>
              <span>{order.shipping.phone}{order.shipping.email ? ` · ${order.shipping.email}` : ''}</span>
              {order.shipping.notes ? <span className="sf-address__note">Note: {order.shipping.notes}</span> : null}
            </div>
          </section>
          <section className="sf-card">
            <h2><CreditCard size={18} /> Payment</h2>
            <div className="sf-address">
              <span>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
              <span>Payment status: <strong>{PAYMENT_STATUS_LABELS[order.paymentStatus]}</strong></span>
            </div>
          </section>
          <section className="sf-card">
            <h2><Truck size={18} /> Need help?</h2>
            <p className="sf-card__note">Call or WhatsApp us with your order number <strong>{order.orderNumber}</strong> and we will assist right away.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
