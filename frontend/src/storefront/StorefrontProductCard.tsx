import { Package, ShoppingCart } from 'lucide-react';
import { formatSh as formatMoney } from './site';
import { useCart } from './cart';
import type { Product } from '@/types';

/** IKI/Electro-style product tile (pcard classes come from storefront.css). */
export default function StorefrontProductCard({ product, compact = false }: { product: Product; compact?: boolean }) {
  const { add } = useCart();
  const oldPrice = product.comparePrice && product.comparePrice > product.price ? product.comparePrice : null;
  const discount = oldPrice ? Math.round(((oldPrice - product.price) / oldPrice) * 100) : 0;
  const outOfStock = product.stock <= 0;

  const stockLabel = outOfStock
    ? 'Out of stock'
    : product.stock <= 5
      ? `Only ${product.stock} left`
      : 'In stock';

  return (
    <article className={`pcard ${compact ? 'pcard--compact' : ''} ${oldPrice ? 'pcard--sale' : ''} ${outOfStock ? 'pcard--out' : ''}`}>
      <div className="pcard__cats">
        <span>{product.category?.name ?? 'Product'}</span>
      </div>
      <span className="pcard__title" title={product.name}>{product.name}</span>
      <div className={`pcard__media ${product.image ? '' : 'pcard__media--empty'}`}>
        {product.image ? (
          <img loading="lazy" src={product.image} alt={product.name} />
        ) : (
          <Package size={compact ? 34 : 44} aria-hidden="true" />
        )}
        {discount > 0 ? <span className="pcard__badge">-{discount}%</span> : null}
      </div>
      <div className="pcard__meta">
        <span className="rating">
          <span
            className="rating__value"
            style={{ fontWeight: 600, color: outOfStock ? 'var(--sale)' : product.stock <= 5 ? '#b45309' : 'var(--green)' }}
          >
            {stockLabel}
          </span>
        </span>
      </div>
      <div className="pcard__foot">
        <span className={`price price--${compact ? 'sm' : 'md'}`}>
          <span className={`price__now ${oldPrice ? 'price__now--sale' : ''}`}>{formatMoney(product.price)}</span>
          {oldPrice ? <del className="price__old">{formatMoney(oldPrice)}</del> : null}
        </span>
        <button
          type="button"
          className="pcard__cart"
          onClick={() => add(product)}
          disabled={outOfStock}
          title={outOfStock ? 'Out of stock' : 'Add to cart'}
          aria-label={outOfStock ? `${product.name} is out of stock` : `Add ${product.name} to cart`}
        >
          <ShoppingCart size={16} />
        </button>
      </div>
    </article>
  );
}
