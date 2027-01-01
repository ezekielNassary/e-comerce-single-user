import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight, CheckCircle2, Circle, FolderTree, Package, ShoppingCart, Users,
  type LucideIcon,
} from 'lucide-react';
import { fetchCategories, fetchProducts } from '@/api/catalog';
import { fetchOrders } from '@/api/orders';
import { fetchCustomers } from '@/api/customers';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatNumber } from '@/lib/format';

interface StatCard {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone: string;
}

const NEXT_STEPS = [
  { title: 'Store settings', detail: 'Store profile, currency, delivery and payment settings.', state: 'next' },
  { title: 'Storefront product pages', detail: 'Dedicated product detail pages and richer category browsing.', state: 'planned' },
];

const READY = [
  'Layered Express API: routes → controllers → services → models',
  'MySQL schema applied (admin_users, categories, products, product_images)',
  'Admin auth: bcrypt passwords, signed 12h tokens, protected admin routes, /auth/admin/login',
  'Public storefront landing (port 5173) backed by /api/v1/storefront (published only)',
  'Product CRUD + multi-image upload (up to 8 photos, primary image), publish/draft + stock status filters',
  'Orders: customer checkout with stock locking, fulfilment statuses, cancel/restock',
  'Category CRUD (departments + subcategories) with the 34 IKI categories imported',
  'TanStack Query data fetching + TanStack Table (server-side paging, search, sorting)',
  'Vite build outputs to api/dist, served by the backend with SPA fallback',
];

const ENDPOINTS = [
  { method: 'GET', path: '/health', note: 'liveness (no DB)' },
  { method: 'GET', path: '/health/ready', note: 'readiness + DB latency' },
  { method: 'POST', path: '/api/v1/auth/admin/login', note: 'email + password → bearer token' },
  { method: 'GET', path: '/api/v1/auth/admin/me', note: 'current admin (token required)' },
  { method: 'POST', path: '/api/v1/products', note: 'admin · create product' },
  { method: 'PATCH', path: '/api/v1/products/:id', note: 'admin · update product' },
  { method: 'GET', path: '/api/v1/products', note: 'admin · token required · page, search, status, sort' },
  { method: 'POST', path: '/api/v1/products/:id/images', note: 'admin · multipart upload (field: images)' },
  { method: 'GET', path: '/api/v1/categories', note: 'admin · token required' },
  { method: 'GET', path: '/api/v1/storefront/products', note: 'public · published only' },
  { method: 'GET', path: '/api/v1/storefront/categories', note: 'public · active categories' },
  { method: 'POST', path: '/api/v1/storefront/orders', note: 'customer · place order (validates stock)' },
  { method: 'POST', path: '/api/v1/auth/customer/register', note: 'public · create customer account' },
  { method: 'GET', path: '/api/v1/orders', note: 'admin · list + status updates' },
  { method: 'GET', path: '/api/v1/customers', note: 'admin · customers with order stats' },
];

export default function DashboardPage() {
  const allQuery = useQuery({
    queryKey: ['products', 'count', 'all'],
    queryFn: ({ signal }) => fetchProducts({ page: 1, limit: 1 }, signal),
  });
  const publishedQuery = useQuery({
    queryKey: ['products', 'count', 'published'],
    queryFn: ({ signal }) => fetchProducts({ page: 1, limit: 1, status: 'published' }, signal),
  });
  const draftQuery = useQuery({
    queryKey: ['products', 'count', 'draft'],
    queryFn: ({ signal }) => fetchProducts({ page: 1, limit: 1, status: 'draft' }, signal),
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(signal),
  });
  const ordersQuery = useQuery({
    queryKey: ['orders', 'count'],
    queryFn: ({ signal }) => fetchOrders({ page: 1, limit: 1 }, signal),
  });
  const customersQuery = useQuery({
    queryKey: ['customers', 'count'],
    queryFn: ({ signal }) => fetchCustomers({ page: 1, limit: 1 }, signal),
  });

  const statValue = (query: { data?: { meta: { total: number } } }) =>
    query.data ? formatNumber(query.data.meta.total) : '—';

  const stats: StatCard[] = [
    { label: 'Total products', value: statValue(allQuery), hint: 'rows in products table', icon: Package, tone: 'yellow' },
    { label: 'Published', value: statValue(publishedQuery), hint: 'visible in the store', icon: CheckCircle2, tone: 'green' },
    { label: 'Drafts', value: statValue(draftQuery), hint: 'not published yet', icon: Circle, tone: 'amber' },
    { label: 'Categories', value: categoriesQuery.data ? formatNumber(categoriesQuery.data.data.length) : '—', hint: 'product categories', icon: FolderTree, tone: 'blue' },
    { label: 'Orders', value: ordersQuery.data ? formatNumber(ordersQuery.data.meta.total) : '—', hint: 'customer orders placed', icon: ShoppingCart, tone: 'green' },
    { label: 'Customers', value: customersQuery.data ? formatNumber(customersQuery.data.meta.total) : '—', hint: 'storefront accounts', icon: Users, tone: 'amber' },
  ];

  return (
    <div className="page">
      <PageHeader
        title="Dashboard"
        description="Signed in as admin — products and categories are fully manageable."
      />

      <div className="stat-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="stat-card">
              <span className={`stat-card__icon stat-card__icon--${stat.tone}`}><Icon size={19} /></span>
              <div className="stat-card__body">
                <span className="stat-card__label">{stat.label}</span>
                <strong className="stat-card__value">{stat.value}</strong>
                <span className="stat-card__hint">{stat.hint}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="dash-grid">
        <section className="card">
          <div className="card__head">
            <div>
              <h3>What comes next</h3>
              <p>Planned modules for the admin dashboard.</p>
            </div>
            <span className="chip">Roadmap</span>
          </div>
          <ul className="step-list">
            {NEXT_STEPS.map((step) => (
              <li key={step.title}>
                <span className={`step-dot ${step.state === 'next' ? 'step-dot--next' : ''}`} />
                <div>
                  <strong>{step.title}</strong>
                  <span>{step.detail}</span>
                </div>
                {step.state === 'next' ? <span className="chip chip--accent">Next</span> : null}
              </li>
            ))}
          </ul>
          <div className="card__links">
            <Link to="/admin/products" className="text-link">Open products <ArrowUpRight size={14} /></Link>
            <Link to="/admin/categories" className="text-link">Open categories <ArrowUpRight size={14} /></Link>
          </div>
        </section>

        <div className="stack">
          <section className="card">
            <div className="card__head">
              <div>
                <h3>Structure ready</h3>
                <p>Wired in this scaffold.</p>
              </div>
              <span className="chip chip--success">Done</span>
            </div>
            <ul className="check-list">
              {READY.map((item) => (
                <li key={item}><CheckCircle2 size={16} /> <span>{item}</span></li>
              ))}
            </ul>
          </section>

          <section className="card">
            <div className="card__head">
              <div>
                <h3>Endpoints</h3>
                <p>Available on the API right now.</p>
              </div>
            </div>
            <ul className="endpoint-list">
              {ENDPOINTS.map((endpoint) => (
                <li key={endpoint.path}>
                  <span className="method-pill">{endpoint.method}</span>
                  <code>{endpoint.path}</code>
                  <span className="endpoint-list__note">{endpoint.note}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <div className="dash-grid dash-grid--bottom">
        <section className="card card--soft">
          <div className="card__head">
            <div>
              <h3>Orders</h3>
              <p>Order list, detail view and status updates — schema to be defined.</p>
            </div>
            <ShoppingCart size={20} />
          </div>
          <span className="chip">Coming next</span>
        </section>
        <section className="card card--soft">
          <div className="card__head">
            <div>
              <h3>Customers</h3>
              <p>Customer directory and order history — schema to be defined.</p>
            </div>
            <Users size={20} />
          </div>
          <span className="chip">Coming next</span>
        </section>
      </div>
    </div>
  );
}
