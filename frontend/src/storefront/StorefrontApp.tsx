import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CircleAlert, Package, ShoppingCart, X } from 'lucide-react';
import { fetchStorefrontCategories, fetchStorefrontProducts } from '@/api/storefront';
import { formatNumber } from '@/lib/format';
import { formatSh as formatMoney } from './site';
import type { Product } from '@/types';
import './storefront.css';
import StorefrontHeader from './StorefrontHeader';
import StorefrontHero from './StorefrontHero';
import StorefrontFooter from './StorefrontFooter';
import StorefrontProductCard from './StorefrontProductCard';
import { buildCategoryTree } from './site';

interface Filters {
  search: string;
  category: string | null;
  onSale: boolean;
}

const EMPTY_FILTERS: Filters = { search: '', category: null, onSale: false };
const PAGE_SIZE = 12;
const MAX_LIMIT = 60; // storefront API caps `limit` at 60

function bestDiscount(products: Product[]): Product | null {
  return products.reduce<Product | null>((best, product) => {
    if (!product.comparePrice || product.comparePrice <= product.price) return best;
    if (!best) return product;
    const saving = product.comparePrice - product.price;
    const bestSaving = (best.comparePrice ?? 0) - best.price;
    return saving > bestSaving ? product : best;
  }, null);
}

function Countdown({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const id = window.setInterval(() => setLeft((value) => (value > 0 ? value - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, []);
  const parts = [
    { label: 'HOURS', value: Math.floor(left / 3600) },
    { label: 'MINS', value: Math.floor((left % 3600) / 60) },
    { label: 'SECS', value: left % 60 },
  ];
  return (
    <div className="countdown">
      {parts.map((part, index) => (
        <div key={part.label} className="countdown__group">
          <span className="countdown__box">{String(part.value).padStart(2, '0')}</span>
          <span className="countdown__label">{part.label}</span>
          {index < parts.length - 1 ? <span className="countdown__colon">:</span> : null}
        </div>
      ))}
    </div>
  );
}

function PriceBlock({ product, size = 'md' }: { product: Product; size?: 'sm' | 'md' | 'lg' }) {
  const oldPrice = product.comparePrice && product.comparePrice > product.price ? product.comparePrice : null;
  return (
    <span className={`price price--${size}`}>
      <span className={`price__now ${oldPrice ? 'price__now--sale' : ''}`}>{formatMoney(product.price)}</span>
      {oldPrice ? <del className="price__old">{formatMoney(oldPrice)}</del> : null}
    </span>
  );
}

function SpecialOffer({ product, onShop }: { product: Product | null; onShop: () => void }) {
  if (!product) return null;
  const oldPrice = product.comparePrice ?? product.price;
  const save = Math.max(0, oldPrice - product.price);
  const stockPct = Math.min(100, Math.max(12, product.stock * 5));

  return (
    <aside className="onsale-card">
      <div className="onsale-card__head">
        <h2>Special Offer</h2>
        <span className="onsale-card__save">Save<br /><strong>{formatMoney(save)}</strong></span>
      </div>
      <div className="onsale-card__media">
        {product.image ? (
          <img src={product.image} alt={product.name} />
        ) : (
          <span
            className="pcard__media--empty pcard__media--lg"
            style={{ display: 'grid', placeItems: 'center', height: 186 }}
            aria-hidden="true"
          >
            <Package size={46} />
          </span>
        )}
      </div>
      <span className="onsale-card__title">{product.name}</span>
      <div className="onsale-card__prices">
        <del>{formatMoney(oldPrice)}</del>
        <span>{formatMoney(product.price)}</span>
      </div>
      <div className="onsale-card__stats">
        <span>Available: <strong>{product.stock}</strong></span>
        <span>Category: <strong>{product.category?.name ?? '—'}</strong></span>
      </div>
      <div className="progress" title="Stock level"><span style={{ width: `${stockPct}%` }} /></div>
      <p className="onsale-card__hurry">Hurry Up! Offer ends in:</p>
      <Countdown seconds={8 * 3600 + 45 * 60} />
      <button type="button" className="btn btn--primary onsale-card__cta" onClick={onShop}>
        <ShoppingCart size={16} /> Shop this deal — {formatMoney(product.price)}
      </button>
    </aside>
  );
}

type TabKey = 'featured' | 'onsale' | 'new';

const TAB_LABELS: Record<TabKey, string> = { featured: 'Featured', onsale: 'On Sale', new: 'New Arrivals' };

function ProductTabs() {
  const [active, setActive] = useState<TabKey>('featured');

  const query = useQuery({
    queryKey: ['storefront', 'tab', active],
    queryFn: ({ signal }) => fetchStorefrontProducts(
      active === 'featured'
        ? { featured: true, limit: 4, sort: 'created_at', order: 'desc' }
        : active === 'onsale'
          ? { onSale: true, limit: 4, sort: 'price', order: 'desc' }
          : { limit: 4, sort: 'created_at', order: 'desc' },
      signal,
    ),
    placeholderData: keepPreviousData,
  });

  const items = query.data?.data ?? [];

  return (
    <div className="ptabs">
      <div className="ptabs__head" role="tablist" aria-label="Product highlights">
        {(Object.keys(TAB_LABELS) as TabKey[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active === key}
            className={active === key ? 'is-active' : ''}
            onClick={() => setActive(key)}
          >
            {TAB_LABELS[key]}
          </button>
        ))}
      </div>
      <div className="pgrid pgrid--4">
        {query.isPending
          ? Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="pcard pcard--compact">
                <div className="pcard__media pcard__media--empty" />
              </div>
            ))
          : items.map((product) => <StorefrontProductCard key={product.id} product={product} compact />)}
        {!query.isPending && items.length === 0 ? (
          <div className="sf-empty">
            <h3>Nothing here yet</h3>
            <p>Published products in this tab will show up here.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function BestDealSide({ product, onShop }: { product: Product; onShop: () => void }) {
  return (
    <article className="bd-card">
      <span className="bd-card__cat">{product.category?.name ?? 'Product'}</span>
      <span className="bd-card__title">{product.name}</span>
      <span className={`bd-card__media ${product.image ? '' : 'pcard__media--empty'}`}>
        {product.image ? <img loading="lazy" src={product.image} alt={product.name} /> : <Package size={40} aria-hidden="true" />}
      </span>
      <div className="bd-card__foot">
        <PriceBlock product={product} size="md" />
        <button type="button" className="circle-btn" onClick={onShop} aria-label={`See ${product.name} in the deals list`}>
          <ShoppingCart size={15} />
        </button>
      </div>
    </article>
  );
}

function BestDeals({ products, onShop }: { products: Product[]; onShop: () => void }) {
  if (products.length < 5) return null;
  const [hero, ...rest] = products;

  return (
    <section className="section bestdeals">
      <div className="container">
        <div className="btabs">
          <button type="button" className="is-active">Best Deals</button>
        </div>
        <div className="bd-grid">
          <div className="bd-side">
            {rest.slice(0, 2).map((product) => <BestDealSide key={product.id} product={product} onShop={onShop} />)}
          </div>
          <article className="bd-hero">
            <span className="bd-hero__cat">{hero.category?.name ?? 'Product'}</span>
            <span className="bd-hero__title">{hero.name}</span>
            <div className={`bd-hero__media ${hero.image ? '' : 'pcard__media--empty'}`}>
              {hero.image ? <img src={hero.image} alt={hero.name} /> : <Package size={72} aria-hidden="true" />}
            </div>
            <div className="bd-hero__foot">
              <PriceBlock product={hero} size="lg" />
              <button type="button" className="btn btn--primary bd-hero__cta" onClick={onShop}>
                <ShoppingCart size={17} /> Shop this deal
              </button>
            </div>
          </article>
          <div className="bd-side">
            {rest.slice(2, 4).map((product) => <BestDealSide key={product.id} product={product} onShop={onShop} />)}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function StorefrontApp() {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [pages, setPages] = useState(1);

  useEffect(() => {
    document.title = 'IKI Group — House of Quality | Home Appliances, Kitchen & Electronics';
  }, []);

  const categoriesQuery = useQuery({
    queryKey: ['storefront', 'categories'],
    queryFn: ({ signal }) => fetchStorefrontCategories(signal),
    staleTime: 60_000,
  });
  const categories = categoriesQuery.data?.data ?? [];
  const tree = useMemo(() => buildCategoryTree(categories), [categories]);

  const scrollToProducts = () => {
    window.setTimeout(() => {
      document.getElementById('products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  };

  const apply = (next: Partial<Filters>, scroll = true) => {
    setFilters((previous) => ({ ...previous, ...next }));
    setPages(1);
    if (scroll) scrollToProducts();
  };

  const onCategory = (slug: string | null) => apply({ category: slug, search: '', onSale: false });
  const onOnSale = () => apply({ category: null, search: '', onSale: true });
  const onOnAll = () => apply({ ...EMPTY_FILTERS });
  const onSearch = (term: string, slug?: string | null) => apply({ search: term, category: slug ?? null, onSale: false });

  const productsQuery = useQuery({
    queryKey: ['storefront', 'products', filters, pages],
    queryFn: ({ signal }) => fetchStorefrontProducts({
      limit: Math.min(MAX_LIMIT, pages * PAGE_SIZE),
      page: 1,
      search: filters.search || undefined,
      category: filters.category ?? undefined,
      onSale: filters.onSale || undefined,
      sort: 'created_at',
      order: 'desc',
    }, signal),
    placeholderData: keepPreviousData,
  });

  const dealQuery = useQuery({
    queryKey: ['storefront', 'deal'],
    queryFn: ({ signal }) => fetchStorefrontProducts({ onSale: true, limit: MAX_LIMIT, sort: 'price', order: 'desc' }, signal),
    staleTime: 60_000,
  });
  const dealProduct = useMemo(() => bestDiscount(dealQuery.data?.data ?? []), [dealQuery.data]);

  const bestDealsQuery = useQuery({
    queryKey: ['storefront', 'best-deals'],
    queryFn: ({ signal }) => fetchStorefrontProducts({ onSale: true, limit: 5, sort: 'price', order: 'desc' }, signal),
    staleTime: 60_000,
  });

  const products = productsQuery.data?.data ?? [];
  const meta = productsQuery.data?.meta;
  const activeCategory = filters.category ? tree.bySlug(filters.category) : undefined;
  const hasFilter = Boolean(filters.search || filters.category || filters.onSale);

  const resultsTitle = filters.search
    ? `Results for “${filters.search}”`
    : activeCategory
      ? activeCategory.name
      : filters.onSale
        ? 'On Sale'
        : 'Featured Products';

  const canLoadMore = Boolean(meta?.hasNextPage) && (meta?.total ?? 0) > products.length && Math.min(MAX_LIMIT, pages * PAGE_SIZE) < (meta?.total ?? 0);

  return (
    <div className="sf-app">
      <StorefrontHeader
        categories={categories}
        activeCategory={filters.category}
        activeOnSale={filters.onSale}
        onSearch={onSearch}
        onCategory={onCategory}
        onOnSale={onOnSale}
        onOnAll={onOnAll}
      />

      <StorefrontHero
        categories={categories}
        activeCategory={filters.category}
        activeOnSale={filters.onSale}
        onCategory={onCategory}
        onOnSale={onOnSale}
        onOnAll={onOnAll}
        onFeatured={onOnAll}
      />

      <section className="section deals-section">
        <div className="container deals-grid">
          <SpecialOffer product={dealProduct} onShop={onOnSale} />
          <ProductTabs />
        </div>
      </section>

      <BestDeals products={bestDealsQuery.data?.data ?? []} onShop={onOnSale} />

      <section className="section" id="products">
        <div className="container">
          <div className="sf-results-head">
            <div>
              <h2>{resultsTitle}</h2>
              <p>
                {meta
                  ? `${formatNumber(meta.total)} published ${meta.total === 1 ? 'product' : 'products'}${activeCategory ? ` in ${activeCategory.name}` : ''}`
                  : 'Loading products…'}
              </p>
            </div>
            {hasFilter ? (
              <span className="sf-chip">
                {filters.search ? `Search: ${filters.search}` : filters.onSale ? 'On sale only' : activeCategory?.name}
                <button type="button" onClick={() => apply({ ...EMPTY_FILTERS })} aria-label="Clear filters">
                  <X size={14} />
                </button>
              </span>
            ) : null}
          </div>

          {productsQuery.isError ? (
            <div className="sf-empty">
              <CircleAlert size={38} />
              <h3>Could not load products</h3>
              <p>{productsQuery.error instanceof Error ? productsQuery.error.message : 'Please try again.'}</p>
              <button type="button" className="btn btn--ghost" style={{ marginTop: 14 }} onClick={() => productsQuery.refetch()}>
                Try again
              </button>
            </div>
          ) : (
            <div className="pgrid pgrid--4">
              {productsQuery.isPending
                ? Array.from({ length: 8 }).map((_, index) => (
                    <div key={index} className="pcard">
                      <div className="pcard__media pcard__media--empty" />
                    </div>
                  ))
                : products.map((product) => <StorefrontProductCard key={product.id} product={product} />)}
              {!productsQuery.isPending && products.length === 0 ? (
                <div className="sf-empty">
                  <Package size={40} />
                  <h3>No products found</h3>
                  <p>Try a different search or category.</p>
                </div>
              ) : null}
            </div>
          )}

          {canLoadMore ? (
            <div className="sf-more">
              <button
                type="button"
                className="btn btn--ghost btn--lg"
                onClick={() => setPages((value) => Math.min(Math.ceil(MAX_LIMIT / PAGE_SIZE), value + 1))}
              >
                Load more products
              </button>
            </div>
          ) : null}

          <p className="sf-admin-note">
            Store owner? <Link to="/auth/admin/login">Sign in to the admin</Link> to manage products and categories.
          </p>
        </div>
      </section>

      <StorefrontFooter categories={categories} onCategory={onCategory} onOnSale={onOnSale} onOnAll={onOnAll} />
    </div>
  );
}
