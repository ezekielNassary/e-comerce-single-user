import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FolderTree, LayoutDashboard, LogOut, Menu, Package, Settings, ShoppingCart, Users, X,
  type LucideIcon,
} from 'lucide-react';
import { fetchServiceStatus } from '@/api/catalog';
import { fetchAdminMe, logoutAdmin } from '@/api/auth';
import { clearToken } from '@/lib/auth';
import { initials } from '@/lib/format';
import logoImg from '@/assets/iki_logo.png';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  { label: 'Overview', items: [{ to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    label: 'Catalog',
    items: [
      { to: '/admin/products', label: 'Products', icon: Package },
      { to: '/admin/categories', label: 'Categories', icon: FolderTree },
    ],
  },
  {
    label: 'Sales',
    items: [
      { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
      { to: '/admin/customers', label: 'Customers', icon: Users },
    ],
  },
  { label: 'System', items: [{ to: '/admin/settings', label: 'Settings', icon: Settings }] },
];

const TITLES: Record<string, string> = {
  '/admin/dashboard': 'Dashboard',
  '/admin/products': 'Products',
  '/admin/categories': 'Categories',
  '/admin/orders': 'Orders',
  '/admin/customers': 'Customers',
  '/admin/settings': 'Settings',
};

function pageTitle(pathname: string): string {
  const match = Object.keys(TITLES).find((path) => pathname === path || pathname.startsWith(`${path}/`));
  return match ? TITLES[match] : 'Not found';
}

export default function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const statusQuery = useQuery({
    queryKey: ['service-status'],
    queryFn: ({ signal }) => fetchServiceStatus(signal),
    refetchInterval: 30_000,
    retry: 0,
    staleTime: 10_000,
  });

  const meQuery = useQuery({
    queryKey: ['admin', 'me'],
    queryFn: ({ signal }) => fetchAdminMe(signal),
    retry: 0,
    staleTime: 60_000,
  });

  const adminUser = meQuery.data?.user ?? null;

  useEffect(() => {
    setMobileOpen(false);
    document.title = `${pageTitle(location.pathname)} — IKI Group Admin`;
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    logoutAdmin().catch(() => undefined);
    clearToken();
    queryClient.clear();
    navigate('/auth/admin/login', { replace: true });
  };

  const apiState = statusQuery.isPending ? 'checking' : statusQuery.isError ? 'down' : 'up';
  const apiLabel = apiState === 'checking' ? 'Checking API…' : apiState === 'up' ? 'API ready' : 'API offline';
  const apiTitle = statusQuery.isError
    ? `${statusQuery.error.message}. Start the backend on port 4004.`
    : `Service ${statusQuery.data?.service ?? ''} v${statusQuery.data?.version ?? ''} · ${statusQuery.data?.environment ?? ''}`;

  return (
    <div className="admin-shell">
      <div className={`sidebar-backdrop ${mobileOpen ? 'is-visible' : ''}`} onClick={() => setMobileOpen(false)} />

      <aside className={`sidebar ${mobileOpen ? 'is-open' : ''}`}>
        <div className="sidebar__brand">
          <img src={logoImg} alt="IKI Group" className="sidebar__logo" />
          <div className="brand-text">
            <strong>IKI Group</strong>
            <span>store admin</span>
          </div>
          <button type="button" className="icon-btn sidebar__close" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar__nav" aria-label="Admin navigation">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label} className="nav-section">
              <span className="nav-section__label">{section.label}</span>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar__footer">
          <div className={`env-pill env-pill--${apiState}`} title={apiTitle}>
            <span className="env-pill__dot" />
            {statusQuery.data?.environment ?? 'development'}
          </div>
          <span className="sidebar__version">v0.1.0 · auth</span>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar__left">
            <button type="button" className="icon-btn topbar__burger" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu size={20} />
            </button>
            <div className="topbar__title">
              <span className="topbar__crumb">Admin</span>
              <h1>{pageTitle(location.pathname)}</h1>
            </div>
          </div>
          <div className="topbar__right">
            <span className={`status-pill status-pill--${apiState}`} title={apiTitle}>
              <span className="status-pill__dot" />
              {apiLabel}
            </span>
            <div className="topbar__user" title={adminUser ? `${adminUser.name} · ${adminUser.email}` : 'Administrator'}>
              <span className="avatar">{adminUser ? initials(adminUser.name) : 'A'}</span>
              <span className="topbar__user-meta">
                <strong>{adminUser?.name ?? 'Administrator'}</strong>
                <small>{adminUser?.email ?? 'signed in'}</small>
              </span>
            </div>
            <button type="button" className="icon-btn icon-btn--bordered" onClick={handleLogout} aria-label="Sign out" title="Sign out">
              <LogOut size={17} />
            </button>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
