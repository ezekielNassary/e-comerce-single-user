import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight, ArrowUpRight, Headphones, Layers, Lock, Package, RefreshCw,
  ShieldCheck, Truck,
} from 'lucide-react';
import { fetchStorefrontCategories, fetchStorefrontProducts } from '@/api/storefront';
import { formatMoney, formatNumber } from '@/lib/format';
import type { Product, StorefrontCategory } from '@/types';

function ProductCard({ product }: { product: Product }) {
  const hasDiscount = Boolean(product.comparePrice && product.comparePrice > product.price);
  return (
    <article className="shop-card">
      <div className="shop-card__media">
        {product.image ? (
          <img src={product.image} alt={product.name} loading="lazy" />
        ) : (
          <span className="shop-card__placeholder" aria-hidden="true">
            <Package size={28} />
          </span>
        )}
        {hasDiscount ? <span className="shop-card__badge">Sale</span> : null}
      </div>
      <div className="shop-card__body">
        <span className="shop-card__cat">{product.category?.name ?? 'Product'}</span>
        <h3 className="shop-card__name">{product.name}</h3>
        <div className="shop-card__price">
          <strong>{formatMoney(product.price)}</strong>
          {hasDiscount ? <s>{formatMoney(product.comparePrice)}</s> : null}
        </div>
      </div>
    </article>
  );
}

function CategoryCard({ category }: { category: StorefrontCategory }) {
  return (
    <a className="cat-card" href="#featured" aria-label={`Browse ${category.name}`}>
      <span className="cat-card__icon" aria-hidden="true">
        <Layers size={20} />
      </span>
      <div className="cat-card__text">
        <strong>{category.name}</strong>
        <span>
          {formatNumber(category.productCount)} {category.productCount === 1 ? 'product' : 'products'}
        </span>
      </div>
      <ArrowUpRight size={16} className="cat-card__arrow" aria-hidden="true" />
    </a>
  );
}

export default function PublicLandingPage() {
  useEffect(() => {
    document.title = 'Store — Quality products, delivered to your door';
  }, []);

  const productsQuery = useQuery({
    queryKey: ['storefront', 'products', { limit: 8 }],
    queryFn: ({ signal }) => fetchStorefrontProducts({ limit: 8, sort: 'created_at', order: 'desc' }, signal),
  });

  const categoriesQuery = useQuery({
    queryKey: ['storefront', 'categories'],
    queryFn: ({ signal }) => fetchStorefrontCategories(signal),
  });

  const products = productsQuery.data?.data ?? [];
  const totalProducts = productsQuery.data?.meta.total ?? 0;
  const categories = categoriesQuery.data?.data ?? [];
  const heroProduct = products[0] ?? null;
  const secondProduct = products[1] ?? null;

  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-container landing-nav__inner">
          <Link to="/" className="landing-brand">
            <span className="brand-mark">S</span>
            <span>
              <strong>Store</strong>
              <small>quality goods, fair prices</small>
            </span>
          </Link>
          <nav className="landing-nav__links" aria-label="Landing sections">
            <a href="#categories">Categories</a>
            <a href="#featured">Featured</a>
            <a href="#why">Why us</a>
          </nav>
          <Link to="/auth/admin/login" className="btn btn--primary btn--sm landing-nav__cta">
            <Lock size={14} /> Admin login
          </Link>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-container landing-hero__inner">
            <div className="landing-hero__copy">
              <span className="landing-eyebrow">Home appliances · Kitchen · Electronics</span>
              <h1>
                Quality products for your home, <span>delivered to your door.</span>
              </h1>
              <p>
                Shop hand-picked home appliances, kitchen essentials, TV &amp; audio and more —
                all from one trusted store with prices you can rely on.
              </p>
              <div className="landing-hero__actions">
                <a href="#featured" className="btn btn--primary btn--lg">
                  Browse featured <ArrowRight size={17} />
                </a>
                <Link to="/auth/admin/login" className="btn btn--ghost-light btn--lg">
                  <Lock size={15} /> Admin login
                </Link>
              </div>
              <dl className="landing-stats">
                <div>
                  <dt>Products in store</dt>
                  <dd>{productsQuery.isPending ? '—' : formatNumber(totalProducts)}</dd>
                </div>
                <div>
                  <dt>Categories</dt>
                  <dd>{categoriesQuery.isPending ? '—' : formatNumber(categories.length)}</dd>
                </div>
                <div>
                  <dt>Customer support</dt>
                  <dd>Daily</dd>
                </div>
              </dl>
            </div>

            <div className="landing-hero__visual" aria-hidden="true">
              <div className="hero-tile hero-tile--main">
                <span className="hero-tile__tag">Featured product</span>
                {heroProduct ? (
                  <>
                    <span className="hero-tile__cat">{heroProduct.category?.name ?? 'Product'}</span>
                    <strong className="hero-tile__name">{heroProduct.name}</strong>
                    <span className="hero-tile__price">{formatMoney(heroProduct.price)}</span>
                  </>
                ) : (
                  <>
                    <span className="hero-tile__cat">Your catalogue</span>
                    <strong className="hero-tile__name">Published products show up here</strong>
                    <span className="hero-tile__price">Live from the store API</span>
                  </>
                )}
              </div>
              <div className="hero-tile hero-tile--float">
                {secondProduct ? (
                  <>
                    <span className="hero-tile__cat">{secondProduct.category?.name ?? 'Product'}</span>
                    <strong className="hero-tile__name">{secondProduct.name}</strong>
                    <span className="hero-tile__price">{formatMoney(secondProduct.price)}</span>
                  </>
                ) : (
                  <>
                    <span className="hero-tile__cat">Always fresh</span>
                    <strong className="hero-tile__name">New arrivals every week</strong>
                  </>
                )}
              </div>
              <span className="hero-glow hero-glow--one" />
              <span className="hero-glow hero-glow--two" />
            </div>
          </div>
        </section>

        <section id="categories" className="landing-section">
          <div className="landing-container">
            <div className="landing-heading">
              <div>
                <span className="landing-eyebrow landing-eyebrow--dark">Shop by category</span>
                <h2>Find what you need, faster.</h2>
              </div>
            </div>

            {categoriesQuery.isError ? (
              <div className="landing-state">
                <p>Could not load categories right now.</p>
              </div>
            ) : (
              <div className="cat-grid">
                {categoriesQuery.isPending
                  ? Array.from({ length: 5 }).map((_, index) => (
                      <span key={index} className="cat-card cat-card--skeleton" />
                    ))
                  : categories.map((category) => <CategoryCard key={category.id} category={category} />)}
                {!categoriesQuery.isPending && categories.length === 0 ? (
                  <div className="landing-state">
                    <p>No categories yet — they will appear here once added in the admin.</p>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </section>

        <section id="featured" className="landing-section landing-section--soft">
          <div className="landing-container">
            <div className="landing-heading">
              <div>
                <span className="landing-eyebrow landing-eyebrow--dark">Featured products</span>
                <h2>Fresh from the store.</h2>
              </div>
              {!productsQuery.isPending && totalProducts > products.length ? (
                <span className="landing-heading__note">
                  Showing {products.length} of {formatNumber(totalProducts)} products
                </span>
              ) : null}
            </div>

            {productsQuery.isError ? (
              <div className="landing-state">
                <p>Could not load products right now. Make sure the store API is running.</p>
              </div>
            ) : (
              <div className="shop-grid">
                {productsQuery.isPending
                  ? Array.from({ length: 4 }).map((_, index) => (
                      <span key={index} className="shop-card shop-card--skeleton" />
                    ))
                  : products.map((product) => <ProductCard key={product.id} product={product} />)}
                {!productsQuery.isPending && products.length === 0 ? (
                  <div className="landing-state">
                    <p>No published products yet — publish a product in the admin and it shows up here.</p>
                  </div>
                ) : null}
              </div>
            )}

            {productsQuery.isError ? (
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => productsQuery.refetch()}
              >
                <RefreshCw size={15} /> Try again
              </button>
            ) : null}
          </div>
        </section>

        <section id="why" className="landing-section">
          <div className="landing-container">
            <div className="landing-heading landing-heading--center">
              <div>
                <span className="landing-eyebrow landing-eyebrow--dark">Why shop with us</span>
                <h2>A store you can count on.</h2>
              </div>
            </div>
            <div className="feature-grid">
              <article className="feature-card">
                <span className="feature-card__icon"><ShieldCheck size={22} /></span>
                <h3>Genuine products</h3>
                <p>Every item is sourced from trusted brands and checked before it reaches you.</p>
              </article>
              <article className="feature-card">
                <span className="feature-card__icon"><Truck size={22} /></span>
                <h3>Reliable delivery</h3>
                <p>Fast, careful delivery straight to your door — with clear pricing on every order.</p>
              </article>
              <article className="feature-card">
                <span className="feature-card__icon"><Headphones size={22} /></span>
                <h3>Support that answers</h3>
                <p>Questions about a product or an order? Our team is on hand to help you sort it out.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="landing-section landing-section--tight">
          <div className="landing-container">
            <div className="landing-cta">
              <div>
                <span className="landing-eyebrow">Store owner?</span>
                <h2>Run the store behind the scenes.</h2>
                <p>Sign in to manage products, categories, orders and settings.</p>
              </div>
              <Link to="/auth/admin/login" className="btn btn--primary btn--lg">
                <Lock size={15} /> Admin login
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer__inner">
          <Link to="/" className="landing-brand landing-brand--footer">
            <span className="brand-mark">S</span>
            <span>
              <strong>Store</strong>
              <small>quality goods, fair prices</small>
            </span>
          </Link>
          <span className="landing-footer__copy">
            © {new Date().getFullYear()} Store · Single-user commerce
          </span>
          <div className="landing-footer__links">
            <a href="#categories">Categories</a>
            <a href="#featured">Featured</a>
            <Link to="/auth/admin/login">Admin login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
