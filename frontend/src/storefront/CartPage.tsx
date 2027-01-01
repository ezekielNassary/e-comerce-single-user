import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Package, ShoppingCart, Trash2 } from 'lucide-react';
import { useCart } from './cart';
import { formatMoney } from './format';

const FREE_THRESHOLD = 500000;
const STANDARD_FEE = 15000;

export default function CartPage() {
  useEffect(() => {
    document.title = 'Shopping cart — IKI Group';
  }, []);
  const { items, count, subtotal, setQuantity, remove, clear } = useCart();

  const shippingEstimate = subtotal >= FREE_THRESHOLD ? 0 : items.length ? STANDARD_FEE : 0;
  const hasStockIssue = items.some((item) => item.stock <= 0 || item.quantity > item.stock);

  return (
    <div className="container sf-page">
      <div className="sf-pagehead">
        <h1>Shopping cart</h1>
        <span>{count} {count === 1 ? 'item' : 'items'}</span>
      </div>

      {items.length === 0 ? (
        <div className="sf-empty-card">
          <span className="sf-empty-card__icon"><ShoppingCart size={30} /></span>
          <h2>Your cart is empty</h2>
          <p>Browse our departments and add something you like — we deliver across Tanzania.</p>
          <Link to="/" className="btn btn--primary btn--lg">Start shopping <ArrowRight size={16} /></Link>
        </div>
      ) : (
        <div className="sf-cart-layout">
          <div className="sf-cart-list">
            {items.map((item) => (
              <div className="sf-cart-row" key={item.productId}>
                <div className="sf-cart-thumb">
                  {item.image ? <img src={item.image} alt="" /> : <Package size={26} aria-hidden="true" />}
                </div>
                <div className="sf-cart-info">
                  <span className="sf-cart-cat">{item.categoryName ?? 'Product'}</span>
                  <strong>{item.name}</strong>
                  <span className="sf-cart-unit">{formatMoney(item.price)} each</span>
                  {item.stock <= 0 ? (
                    <span className="sf-cart-warn">Out of stock — remove this item to continue</span>
                  ) : item.quantity > item.stock ? (
                    <span className="sf-cart-warn">Only {item.stock} left in stock</span>
                  ) : null}
                </div>
                <div className="sf-qty" aria-label={`Quantity for ${item.name}`}>
                  <button type="button" onClick={() => setQuantity(item.productId, item.quantity - 1)} disabled={item.quantity <= 1} aria-label="Decrease quantity">−</button>
                  <span>{item.quantity}</span>
                  <button type="button" onClick={() => setQuantity(item.productId, item.quantity + 1)} disabled={item.quantity >= Math.max(1, item.stock)} aria-label="Increase quantity">+</button>
                </div>
                <div className="sf-cart-line">{formatMoney(item.price * item.quantity)}</div>
                <button type="button" className="sf-cart-remove" onClick={() => remove(item.productId)} aria-label={`Remove ${item.name}`} title="Remove from cart">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <div className="sf-cart-actions">
              <Link to="/" className="btn btn--ghost">Continue shopping</Link>
              <button type="button" className="sf-textbtn" onClick={clear}>Clear cart</button>
            </div>
          </div>

          <aside className="sf-summary">
            <h2>Order summary</h2>
            <dl>
              <div><dt>Subtotal ({count} {count === 1 ? 'item' : 'items'})</dt><dd>{formatMoney(subtotal)}</dd></div>
              <div><dt>Standard delivery</dt><dd>{shippingEstimate === 0 ? 'FREE' : formatMoney(shippingEstimate)}</dd></div>
            </dl>
            <p className="sf-summary__note">
              {subtotal >= FREE_THRESHOLD
                ? 'You qualify for free standard delivery.'
                : `Add ${formatMoney(FREE_THRESHOLD - subtotal)} more for free standard delivery.`}
            </p>
            {hasStockIssue ? (
              <p className="sf-summary__warn">Fix the stock warnings above before checking out.</p>
            ) : null}
            <div className="sf-summary__total">
              <span>Estimated total</span>
              <strong>{formatMoney(subtotal + shippingEstimate)}</strong>
            </div>
            {hasStockIssue ? (
              <button type="button" className="btn btn--primary btn--lg sf-summary__cta" disabled>Proceed to checkout</button>
            ) : (
              <Link to="/checkout" className="btn btn--primary btn--lg sf-summary__cta">
                Proceed to checkout <ArrowRight size={16} />
              </Link>
            )}
            <p className="sf-summary__hint">Delivery options and payment method are chosen at checkout.</p>
          </aside>
        </div>
      )}
    </div>
  );
}
