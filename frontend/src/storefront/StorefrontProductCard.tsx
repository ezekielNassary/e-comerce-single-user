import { Package, ShoppingCart } from 'lucide-react';
import { formatSh as formatMoney } from './site';
import type { Product } from '@/types';

/** IKI/Electro-style product tile (pcard classes come from storefront.css). */
export default function StorefrontProductCard({ product, compact = false }: { product: Product; compact?: boolean }) {
  const oldPrice = product.comparePrice && product.comparePrice > product.price ? product.comparePrice : null;
  const discount = oldPrice ? Math.round(((oldPrice - product.price) / oldPrice) * 100) : 0;

  return (
    <article className={`pcard ${compact ? 'pcard--compact' : ''} ${oldPrice ? 'pcard--sale' : ''}`}>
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
            style={{ fontWeight: 600, color: product.stock > 0 ? 'var(--green)' : 'var(--sale)' }}
          >
            {product.stock > 0 ? 'In stock' : 'Out of stock'}
          </span>
        </span>
      </div>
      <div className="pcard__foot">
        <span className={`price price--${compact ? 'sm' : 'md'}`}>
          <span className={`price__now ${oldPrice ? 'price__now--sale' : ''}`}>{formatMoney(product.price)}</span>
          {oldPrice ? <del className="price__old">{formatMoney(oldPrice)}</del> : null}
        </span>
        <span className="pcard__cart" title="Cart & checkout come with the storefront phase" aria-hidden="true">
          <ShoppingCart size={16} />
        </span>
      </div>
    </article>
  );
}
