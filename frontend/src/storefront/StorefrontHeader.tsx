import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ChefHat, ChevronRight, CookingPot, Instagram, Laptop, List, Lock, LogIn, Mail, Menu,
  Percent, Refrigerator, Search, ShoppingCart, Snowflake, Sofa, Sparkles, Tag, Tv, User,
  WashingMachine, X, type LucideIcon,
} from 'lucide-react';
import { fetchStorefrontProducts } from '@/api/storefront';
import type { Customer, StorefrontCategory } from '@/types';
import { formatSh as formatMoney } from './site';
import { useCart } from './cart';
import { useStorefrontNav } from './nav';
import { buildCategoryTree, DEPT_SHORTCUTS, NAV_DEPARTMENTS, SITE, type CategoryTree, type DeptLink } from './site';

interface HeaderProps {
  categories: StorefrontCategory[];
  customer: Customer | null;
}

const DEPT_ICONS: Record<string, LucideIcon> = {
  'home-appliances': Refrigerator,
  'kitchen-dining': CookingPot,
  'tv-audio': Tv,
  'electronics-computers': Laptop,
  electronics: Laptop,
  'furniture-living': Sofa,
  'refrigerators-freezers': Snowflake,
  'cookers-ovens': ChefHat,
  'washing-machines': WashingMachine,
};

function deptIcon(slug: string | null | undefined): LucideIcon {
  return (slug && DEPT_ICONS[slug]) || Tag;
}

function WhatsAppIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.01-1.04 2.47 0 1.46 1.06 2.87 1.21 3.07.15.2 2.09 3.2 5.07 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.13-.27-.2-.57-.35zM12.04 2C6.55 2 2.1 6.45 2.1 11.94c0 1.75.46 3.46 1.32 4.97L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.49 0 9.94-4.45 9.94-9.94C21.98 6.45 17.53 2 12.04 2zm0 18.13c-1.56 0-3.09-.42-4.42-1.21l-.32-.19-3.12.82.83-3.04-.2-.33a8.16 8.16 0 0 1-1.25-4.34c0-4.52 3.68-8.2 8.2-8.2 4.52 0 8.2 3.68 8.2 8.2 0 4.52-3.68 8.19-8.2 8.19z" />
    </svg>
  );
}

function TopBar() {
  const waNumber = SITE.whatsapp.replace(/[^0-9]/g, '');
  const instaHandle = SITE.instagram.replace(/^@/, '');
  return (
    <div className="topbar">
      <div className="container topbar__inner">
        <div className="topbar__left">
          <a
            href={`https://wa.me/${waNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className="topbar__link topbar__link--wa"
            aria-label={`Chat with us on WhatsApp at ${SITE.phone}`}
          >
            <WhatsAppIcon size={15} /> <span>{SITE.phone}</span>
          </a>
          <a href={`mailto:${SITE.email}`} className="topbar__link topbar__link--mail">
            <Mail size={14} className="topbar__icon" /> <span>{SITE.email}</span>
          </a>
          <a
            href={`https://www.instagram.com/${instaHandle}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="topbar__link topbar__link--insta"
            aria-label={`IKI Group on Instagram — @${instaHandle}`}
          >
            <Instagram size={14} /> <span>@{instaHandle}</span>
          </a>
        </div>
        <div className="topbar__right">
          <span className="topbar__link topbar__link--static">
            <Tag size={14} /> TZS · Tanzanian Shilling
          </span>
          <Link to="/auth/admin/login" className="topbar__link topbar__link--account">
            <LogIn size={14} />
            <span>Admin login</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

function SearchBox({
  categories,
  onSearch,
  onOnAll,
}: {
  categories: StorefrontCategory[];
  onSearch: (term: string, categorySlug?: string | null) => void;
  onOnAll: () => void;
}) {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(q.trim()), 250);
    return () => window.clearTimeout(id);
  }, [q]);

  useEffect(() => {
    const handler = (event: globalThis.MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const suggestions = useQuery({
    queryKey: ['storefront', 'suggest', debounced, category],
    queryFn: ({ signal }) => fetchStorefrontProducts({ search: debounced, category: category || undefined, limit: 5 }, signal),
    enabled: open && debounced.length >= 2,
    staleTime: 30_000,
  });

  const submit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const term = q.trim();
    if (!term && !category) {
      onOnAll();
      return;
    }
    setOpen(false);
    onSearch(term, category || null);
  };

  const items = suggestions.data?.data ?? [];

  return (
    <div className="search" ref={boxRef}>
      <form className="search__form" onSubmit={submit} role="search">
        <Search size={18} className="search__leading" />
        <input
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          onFocus={() => items.length && setOpen(true)}
          placeholder="Search for products"
          aria-label="Search for products"
        />
        <select
          value={category}
          onChange={(event) => {
            setCategory(event.target.value);
            if (!q.trim() && event.target.value) onSearch('', event.target.value);
          }}
          aria-label="All categories"
        >
          <option value="">All Categories</option>
          {categories.map((item) => (
            <option key={item.id} value={item.slug}>{item.name}</option>
          ))}
        </select>
        <button type="submit" className="search__btn" aria-label="Search">
          <Search size={18} />
        </button>
      </form>
      {open && debounced.length >= 2 ? (
        <div className="search__panel">
          {suggestions.isFetching ? <div className="search__empty">Searching…</div> : null}
          {!suggestions.isFetching && !items.length ? (
            <div className="search__empty">No products match “{debounced}”.</div>
          ) : null}
          {!suggestions.isFetching && items.map((product) => (
            <button
              type="button"
              key={product.id}
              className="search__item sf-linkish"
              onClick={() => {
                setOpen(false);
                setQ(product.name);
                onSearch(product.name);
              }}
            >
              <span className="search__item-name">{product.name}</span>
              <span className="search__item-price">{formatMoney(product.price)}</span>
            </button>
          ))}
          {!suggestions.isFetching && items.length ? (
            <button type="button" className="search__all" onClick={() => submit(new Event('submit') as unknown as React.SyntheticEvent<HTMLFormElement>)}>
              View all results <ChevronRight size={14} />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function HeaderActions({ customer }: { customer: Customer | null }) {
  const { count, subtotal } = useCart();
  return (
    <div className="hactions">
      <Link
        to={customer ? '/account' : '/account/login'}
        className="haction haction--account"
        title={customer ? `My account — ${customer.name}` : 'Sign in or create an account'}
      >
        <User size={24} />
        <span className="haction__account-text">
          {customer ? customer.name.split(/\s+/)[0] : 'Sign in'}
        </span>
      </Link>
      <Link to="/cart" className="haction haction--cart" title="View cart" aria-label={`Cart — ${count} items`}>
        <span className="haction__cart-icon">
          <ShoppingCart size={26} />
          <span className="haction__count">{count}</span>
        </span>
        <span className="haction__total">{formatMoney(subtotal)}</span>
      </Link>
      <Link to="/auth/admin/login" className="haction--admin" title="Store administration">
        <Lock size={15} /> <span>Admin</span>
      </Link>
    </div>
  );
}

function DepartmentsDropdown({
  open, tree, activeCategory, activeOnSale,
}: {
  open: boolean;
  tree: CategoryTree;
  activeCategory: string | null;
  activeOnSale: boolean;
}) {
  const nav = useStorefrontNav();
  if (!open) return null;

  const shortcutIcons: LucideIcon[] = [Tag, Percent, Sparkles];

  const openShortcut = (event: ReactMouseEvent<HTMLAnchorElement>, shortcut: DeptLink) => {
    event.preventDefault();
    if (shortcut.onSale) nav.goOnSale();
    else if (shortcut.featured) nav.goAll();
    else nav.goAll();
  };

  return (
    <div className="dept-dropdown">
      <ul>
        {DEPT_SHORTCUTS.map((shortcut, index) => {
          const Icon = shortcutIcons[index] ?? Tag;
          return (
            <li key={shortcut.label}>
              <a
                href="#products"
                onClick={(event) => openShortcut(event, shortcut)}
                className={shortcut.onSale && activeOnSale ? 'is-current' : ''}
              >
                <Icon />
                <span>{shortcut.label}</span>
                {shortcut.onSale ? <ChevronRight size={15} /> : null}
              </a>
            </li>
          );
        })}

        {tree.departments.map((department) => {
          const children = tree.childrenOf(department.id);
          const Icon = deptIcon(department.slug);
          return (
            <li key={department.id}>
              <a
                href="#products"
                onClick={(event) => {
                  event.preventDefault();
                  nav.goCategory(department.slug);
                }}
                className={activeCategory === department.slug ? 'is-current' : ''}
              >
                <Icon />
                <span>{department.name}</span>
                {children.length > 0 ? <ChevronRight size={15} /> : null}
              </a>
              {children.length > 0 ? (
                <ul className="dept-dropdown__sub">
                  {children.map((child) => (
                    <li key={child.id}>
                      <a
                        href="#products"
                        onClick={(event) => {
                          event.preventDefault();
                          nav.goCategory(child.slug);
                        }}
                        className={activeCategory === child.slug ? 'is-current' : ''}
                      >
                        <span>{child.name}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function StorefrontHeader({ categories, customer }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [deptOpen, setDeptOpen] = useState(false);
  const deptRef = useRef<HTMLDivElement>(null);
  const [searchParams] = useSearchParams();
  const nav = useStorefrontNav();

  const activeCategory = searchParams.get('category');
  const activeOnSale = searchParams.get('on_sale') === '1';
  const tree = buildCategoryTree(categories);

  useEffect(() => {
    const handler = (event: globalThis.MouseEvent) => {
      if (deptRef.current && !deptRef.current.contains(event.target as Node)) setDeptOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  return (
    <header className="site-header">
      <TopBar />

      <div className="header-main">
        <div className="container header-main__inner">
          <button type="button" className="header-burger" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu size={26} />
          </button>
          <Link to="/" className="logo" aria-label="IKI Group — House of Quality">
            <img src="/iki-logo.png" alt="IKI Group" className="logo__img" />
            <span className="logo__sub">GROUP</span>
          </Link>
          <SearchBox categories={tree.departments} onSearch={nav.goSearch} onOnAll={nav.goAll} />
          <HeaderActions customer={customer} />
        </div>
      </div>

      <nav className="navrow" aria-label="Main navigation">
        <div className="container navrow__inner">
          <div
            className="navrow__dept"
            ref={deptRef}
            onMouseEnter={() => setDeptOpen(true)}
            onMouseLeave={() => setDeptOpen(false)}
          >
            <button
              type="button"
              className="dept-btn"
              aria-expanded={deptOpen}
              onClick={() => setDeptOpen((value) => !value)}
            >
              <List size={18} /> All Departments
            </button>
            <DepartmentsDropdown
              open={deptOpen}
              tree={tree}
              activeCategory={activeCategory}
              activeOnSale={activeOnSale}
            />
          </div>
          <div className="navrow__links">
            <a
              href="#products"
              className={`navrow__link navrow__link--accent ${activeOnSale ? 'is-current' : ''}`}
              onClick={(event) => {
                event.preventDefault();
                nav.goOnSale();
              }}
            >
              SuperDeals
            </a>
            {NAV_DEPARTMENTS.map((item) => (
              <a
                key={item.slug}
                href="#products"
                className={`navrow__link ${activeCategory === item.slug ? 'is-current' : ''}`}
                onClick={(event) => {
                  event.preventDefault();
                  nav.goCategory(item.slug);
                }}
              >
                {item.label}
              </a>
            ))}
            <a href="#brands" className="navrow__link">Featured Brands</a>
          </div>
          <span className="navrow__note">{SITE.freeShippingNote}</span>
        </div>
      </nav>

      {mobileOpen ? (
        <div className="mdrawer">
          <div className="mdrawer__backdrop" onClick={() => setMobileOpen(false)} />
          <aside className="mdrawer__panel">
            <div className="mdrawer__head">
              <Link to="/" className="logo logo--sm" aria-label="IKI Group" onClick={() => setMobileOpen(false)}>
                <img src="/iki-logo.png" alt="IKI Group" className="logo__img" />
                <span className="logo__sub">GROUP</span>
              </Link>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                <X size={22} />
              </button>
            </div>
            <div className="mdrawer__search">
              <SearchBox
                categories={tree.departments}
                onSearch={(term, slug) => {
                  setMobileOpen(false);
                  nav.goSearch(term, slug);
                }}
                onOnAll={() => {
                  setMobileOpen(false);
                  nav.goAll();
                }}
              />
            </div>
            <div className="mdrawer__section">
              <h4>Menu</h4>
              <a
                href="#products"
                className="mdrawer__link"
                onClick={(event) => {
                  event.preventDefault();
                  setMobileOpen(false);
                  nav.goOnSale();
                }}
              >
                SuperDeals
              </a>
              {tree.departments.map((department) => (
                <a
                  key={department.id}
                  href="#products"
                  className="mdrawer__link"
                  onClick={(event) => {
                    event.preventDefault();
                    setMobileOpen(false);
                    nav.goCategory(department.slug);
                  }}
                >
                  <IconFor slug={department.slug} /> {department.name}
                </a>
              ))}
            </div>
            <div className="mdrawer__section">
              <h4>All Departments</h4>
              {tree.departments.flatMap((department) => [
                <a
                  key={`d-${department.id}`}
                  href="#products"
                  className="mdrawer__link"
                  onClick={(event) => {
                    event.preventDefault();
                    setMobileOpen(false);
                    nav.goCategory(department.slug);
                  }}
                >
                  <IconFor slug={department.slug} /> {department.name}
                </a>,
                ...tree.childrenOf(department.id).map((child) => (
                  <a
                    key={`c-${child.id}`}
                    href="#products"
                    className="mdrawer__link"
                    style={{ paddingLeft: 18 }}
                    onClick={(event) => {
                      event.preventDefault();
                      setMobileOpen(false);
                      nav.goCategory(child.slug);
                    }}
                  >
                    {child.name}
                  </a>
                )),
              ])}
            </div>
            <div className="mdrawer__section">
              <h4>Account</h4>
              <Link to={customer ? '/account' : '/account/login'} className="mdrawer__link" onClick={() => setMobileOpen(false)}>
                <User size={15} /> {customer ? `My account (${customer.name.split(/\s+/)[0]})` : 'Sign in / Register'}
              </Link>
              {customer ? (
                <Link to="/account/orders" className="mdrawer__link" onClick={() => setMobileOpen(false)}>
                  <ShoppingCart size={15} /> My orders
                </Link>
              ) : null}
              <Link to="/auth/admin/login" className="mdrawer__link" onClick={() => setMobileOpen(false)}>
                <Lock size={15} /> Admin login
              </Link>
            </div>
          </aside>
        </div>
      ) : null}
    </header>
  );
}

function IconFor({ slug }: { slug: string }) {
  const Icon = deptIcon(slug);
  return <Icon size={15} />;
}
