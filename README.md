# e-comerce-single-user

Single-user e-commerce — a **Node.js + Express + MySQL** API with a **Vite + React + TypeScript** frontend (port 5173): a **public landing page at `/`**, an **admin login at `/auth/admin/login`**, and a protected **admin dashboard under `/admin/*`** built with TanStack Query + TanStack Table. The frontend builds into `api/dist`, which the backend serves with SPA fallback on one port.

> Status: **full storefront commerce** — IKI Group storefront on port 5173 (home, **cart**, **customer accounts**, **checkout → orders**, account order history); admin authentication protects `/admin/*`; products (CRUD + multi-image upload + **stock status filters**), categories (34 IKI departments + subcategories), **Orders** (fulfilment + payment status, cancel restocks) and **Customers** (accounts + spend stats) are all managed from the admin. Orders lock product rows, validate stock and published status, decrement units atomically (customers cannot buy more than available / out-of-stock products). Next: store settings, product detail pages, online payment gateway.

---

## 1. Stack

| Layer | Tech |
|---|---|
| Backend | Node.js (>= 20), Express 5 (JavaScript, ESM), MySQL 8 via `mysql2` |
| Backend layout | `routes → controllers → services → models`, plus `utils`, `middlewares`, `config`, `db` |
| Database | MySQL — `ecom_single_user` (InnoDB, utf8mb4, UTC timestamps) |
| Frontend | Vite 6, React 19, TypeScript, React Router 7, TanStack Query v5, TanStack Table v8, lucide-react |
| Serving | `frontend` builds to `api/dist`; Express serves the SPA and `/api/v1`, `/health`, `/uploads` |
| Ports | API `4004`, frontend dev `5173` (public landing + admin) |

## 2. Structure

```
e-comerce-single-user/
├── package.json                  root convenience scripts (api:dev, frontend:dev, build, db:setup, seed…)
├── api/                          backend (Node.js + Express + MySQL)
│   ├── .env.example  .env        environment (real .env is gitignored)
│   ├── database/
│   │   └── schema.sql            schema: admin_users, categories, products, product_images, customers, orders, order_items
│   ├── scripts/
│   │   ├── db-setup.js           applies database/schema.sql
│   │   ├── seed.js               starter demo data (5 categories, 27 products + default admin)
│   │   ├── create-admin.js       `npm run admin:create` — create admin / reset password
│   │   ├── import-iki-categories.js  `npm run categories:import-iki` — 5 departments + 29 subcategories
│   │   └── health-check.js       `npm run health` → exits non-zero when not ready
│   ├── uploads/products/         product images written by multer, served at /uploads/products/… (gitignored)
│   ├── dist/                     built admin dashboard (frontend build output, gitignored)
│   └── src/
│       ├── index.js              listen, graceful shutdown, PM2 ready signal
│       ├── app.js                express wiring, static /uploads, SPA fallback, error handling
│       ├── config/index.js       dotenv by absolute path + required env validation
│       ├── db/pool.js            lazy mysql2 pool (UTC session tz, allowPublicKeyRetrieval)
│       ├── routes/               auth.routes.js, storefront.routes.js, product.routes.js, category.routes.js, index.js
│       ├── controllers/          auth, storefront, product, category, status
│       ├── services/             auth (bcrypt/JWT), storefront, product, category (validation, pagination, DTOs)
│       ├── models/               adminUser, customer, order, product, category models (parameterised SQL)
│       ├── middlewares/          requireAdmin.js, requireCustomer.js, upload.js (multer image uploads), requestId.js, error.js
│       └── utils/                ApiError, logger, asyncHandler, pagination helpers
└── frontend/                     public landing + admin dashboard (Vite + React + TypeScript)
    ├── vite.config.ts            port 5173, proxies /api /uploads /health → :4004, build → ../api/dist
    └── src/
        ├── main.tsx  App.tsx     QueryClientProvider + routes: `/`, `/auth/admin/login`, `/admin/*`
        ├── api/                  http.ts (fetch wrapper + ApiError + bearer header), auth.ts, storefront.ts, catalog.ts
        ├── types/                API DTOs (Product, Category, AdminUser, StorefrontCategory…)
        ├── lib/                  queryClient.ts, auth.ts (token storage), format.ts (TSh money, dates, initials)
        ├── hooks/                useDebouncedValue.ts
        ├── components/layout/    AdminLayout.tsx (sidebar, topbar with admin + sign out, mobile drawer)
        ├── components/auth/      RequireAdmin.tsx (redirects to /auth/admin/login)
        ├── components/ui/        DataTable.tsx, PageHeader.tsx, Badge.tsx, ModulePlaceholder.tsx
        ├── storefront/           IKI-look storefront: StorefrontApp, Header (search, All Departments,
        │                         mobile drawer), Hero (departments panel + slider + promos), ProductCard,
        │                         Footer, site.ts (brand content + formatSh), storefront.css (generated)
        ├── pages/                PublicLandingPage (lazy-loads StorefrontApp), AdminLoginPage, DashboardPage,
        │                         ProductsPage, CategoriesPage (full CRUD), OrdersPage, CustomersPage,
        │                         SettingsPage, NotFoundPage
└── tools/
    └── scope-iki-css.cjs       regenerates frontend/src/storefront/storefront.css from the IKI stylesheet
        └── styles.css            design system (dark sidebar, yellow accent, cards, table, responsive)
```

## 3. Getting started

### Prerequisites
- Node.js 20+ and npm
- MySQL 8.x running on `127.0.0.1:3306`

### 3.1 Install dependencies
```bash
cd /home/easy-digital/Documents/WebProjects/e-comerce-single-user
npm run install:all          # npm --prefix api install --include=dev && npm --prefix frontend install --include=dev
```

### 3.2 Create the database and app user (run once, as MySQL root)
```sql
CREATE DATABASE IF NOT EXISTS ecom_single_user CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS 'ecom_app'@'127.0.0.1' IDENTIFIED BY 'choose-a-password';
CREATE USER IF NOT EXISTS 'ecom_app'@'localhost' IDENTIFIED BY 'choose-a-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES ON ecom_single_user.* TO 'ecom_app'@'127.0.0.1';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES ON ecom_single_user.* TO 'ecom_app'@'localhost';
FLUSH PRIVILEGES;
```
Example: `mysql -u root -p -h 127.0.0.1 < setup.sql`

### 3.3 Configure environment
```bash
cp api/.env.example api/.env     # then edit DB_PASSWORD, JWT_SECRET if needed
```

### 3.4 Create tables and seed demo data
```bash
npm run db:setup             # applies api/database/schema.sql
npm run seed                 # 5 categories + 27 demo products + default admin
```
Admin credentials live in `api/.env` (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) — `npm run seed`
creates the first admin from them (the committed local values are **`admin@example.com` / `Admin@12345`**
and the same values are in `api/.env.example` as placeholders). `npm run admin:create` also reads them.
Change the password any time:
```bash
npm --prefix api run admin:create -- --name "Store Administrator" --email admin@example.com --password "YourStrong@Pass" --reset
```
```

### 3.5 Run in development
```bash
npm run api:dev              # API on http://localhost:4004 (nodemon)
npm run frontend:dev         # frontend on http://localhost:5173 (proxies /api → :4004)
```
- Public landing: **http://localhost:5173/** (published products + active categories only)
- Admin login: **http://localhost:5173/auth/admin/login**
- Admin dashboard: **http://localhost:5173/admin** (redirects to the login page when signed out)

### 3.6 Production-style run (single port)
```bash
npm run build                # tsc --noEmit && vite build → api/dist
npm start                    # API serves the built dashboard + API on http://localhost:4004
```
Health check: `npm --prefix api run health`.

## 4. Backend

### Request flow
`route` → `controller` (HTTP only) → `service` (validation, params, DTO mapping) → `model` (SQL) → MySQL.
Errors are thrown as `ApiError` and shaped by `middlewares/error.js` into one envelope:

```json
{ "error": { "code": "NOT_FOUND", "message": "Route GET /api/v1/nope was not found", "requestId": "…" } }
```
Driver errors are translated (`ER_DUP_ENTRY` → 409, `ER_NO_REFERENCED_ROW_2` → 400, MySQL connection errors → 503, bad JSON → 400 `INVALID_JSON`). Every response carries `x-request-id`.

### Health probes
| Route | Behaviour |
|---|---|
| `GET /health` and `/health/live` | process liveness — never touches MySQL |
| `GET /health/ready` | `200` when MySQL answers, `503` with `checks.database = down` otherwise |
| `GET /health/detailed` | readiness + pid, node version, memory, uptime |

The pool is created lazily, so the API still boots (and fails readiness honestly) when MySQL is down.

### API endpoints (current)
| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| GET | `/api/v1/status` | public | service banner (`frontendBuilt` flag, env, version) |
| POST | `/api/v1/auth/admin/login` | public | `{ email, password }` → `{ token, tokenType: "Bearer", expiresIn, user }` |
| GET | `/api/v1/auth/admin/me` | admin | current admin from the bearer token |
| POST | `/api/v1/auth/admin/logout` | admin | stateless; client discards the token |
| POST | `/api/v1/auth/customer/register` | public | `{ name, email, phone?, password }` → `{ token, user }` (`201`); `409 EMAIL_TAKEN`, password ≥ 8 chars |
| POST | `/api/v1/auth/customer/login` | public | `{ email, password }` → customer bearer token (7 days); `401 INVALID_CREDENTIALS` |
| GET | `/api/v1/auth/customer/me` | customer | current customer from the customer token |
| POST | `/api/v1/auth/customer/logout` | customer | stateless |
| POST | `/api/v1/storefront/orders` | customer | checkout — `{ items: [{ product_id, quantity }], delivery_method: "standard"\|"express", payment_method: "cod"\|"mpesa"\|"airtel"\|"tigo"\|"card", shipping: { name, phone, email?, address, city, notes? } }` (`201`). Locks product rows (`FOR UPDATE`), rejects draft/unpublished or insufficient stock with `409 STOCK_PROBLEM` + `details.items[]`, snapshots prices, decrements stock atomically. Delivery: standard Sh 15,000 (free ≥ Sh 500,000), express Sh 40,000 |
| GET | `/api/v1/account/orders` | customer | the signed-in customer's orders with items + pagination meta |
| GET | `/api/v1/account/orders/:id` | customer | one order belonging to the customer (`404` otherwise) |
| GET | `/api/v1/storefront/products` | public | **published only**; `limit` (default 8, max 60), `page`, `search`, `category` (slug, includes its subcategories) or `category_id`, `on_sale=1`, `featured=1`, `sort` (`created_at`\|`name`\|`price`\|`featured`) |
| GET | `/api/v1/storefront/categories` | public | active categories (flat, with `parentId`) + published counts |
| GET | `/api/v1/products` | admin | paginated list. Query: `page` (default 1), `limit` (default 10, max 100), `search` (name/sku/slug), `status` (`draft`\|`published`), `category_id`, `stock_status` (`in_stock`\|`low_stock`\|`out_of_stock`), `sort` (`created_at`\|`updated_at`\|`name`\|`price`\|`stock`\|`status`), `order` (`asc`\|`desc`) |
| GET | `/api/v1/orders` | admin | paginated orders: `page`, `limit`, `search` (order number / customer / phone), `status`, `sort` (`created_at`\|`total`\|`status`\|`order_number`), `order` |
| GET | `/api/v1/orders/:id` | admin | full order: customer, shipping, items, totals |
| PATCH | `/api/v1/orders/:id` | admin | `{ status?, payment_status? }`; cancelling restocks every line (once — cancelled orders cannot be reopened), delivering marks an unpaid order paid |
| GET | `/api/v1/customers` | admin | paginated customers with `ordersCount`, `totalSpent` (excl. cancelled), `lastOrderAt`; `search` name/email/phone, `sort` `created_at`\|`name`\|`orders_count`\|`total_spent` |
| GET | `/api/v1/customers/:id` | admin | customer profile + recent orders |
| POST | `/api/v1/products` | admin | create — `{ name*, price*, slug?, sku?, category_id?, compare_price?, stock?, status?, is_featured?, short_description?, description? }` (`201`); slug auto-generated & unique, SKU unique (`409 SKU_TAKEN`, `409 SLUG_TAKEN`) |
| GET | `/api/v1/products/:id` | admin | full product incl. `description` + `images[]` (`{ id, path, altText, sortOrder, isPrimary }`) |
| PATCH/PUT | `/api/v1/products/:id` | admin | partial update (any of the create fields) |
| DELETE | `/api/v1/products/:id` | admin | deletes product, `product_images` rows (cascade) and the image files |
| POST | `/api/v1/products/:id/images` | admin | multipart, field **`images`** (repeatable): up to 8 files, 5 MB each, JPG/PNG/WEBP/GIF. First image becomes primary; returns `{ data: images[] }` (`201`). Errors: `413 IMAGE_TOO_LARGE`, `400 TOO_MANY_IMAGES`/`UNEXPECTED_FIELD`, `415 UNSUPPORTED_MEDIA_TYPE`, `422` when no file is attached |
| DELETE | `/api/v1/products/:id/images/:imageId` | admin | removes a single image (file + row); deleting the primary promotes the next image |
| PATCH | `/api/v1/products/:id/images/:imageId/primary` | admin | marks that image as the product's primary image |
| GET | `/api/v1/categories` | admin | categories with `productCount` / `publishedCount` |
| POST | `/api/v1/categories` | admin | create — `{ name*, slug?, description?, parent_id?, is_active?, sort_order? }` (`201`) |
| PATCH/PUT | `/api/v1/categories/:id` | admin | partial update; slug auto-slugged/unique when omitted on create |
| DELETE | `/api/v1/categories/:id` | admin | `409 CATEGORY_IN_USE` while products exist, `409 CATEGORY_HAS_CHILDREN` while subcategories exist |

Category rules: two levels only (department → subcategory); parent must be a top-level category and can't be
the category itself or one of its children; a department that has subcategories can't be moved under another
department; slugs are lowercase-hyphen (`a-z0-9-`), auto-generated from the name with a numeric suffix on
collision and `409 SLUG_TAKEN` when an explicit slug collides; validation errors are `422 VALIDATION_ERROR`.

Admin routes require `Authorization: Bearer <token>`; missing/invalid/expired tokens answer
`401` with the standard error envelope (`UNAUTHORIZED`, `INVALID_TOKEN`, `TOKEN_EXPIRED`).
Login failures answer `401 INVALID_CREDENTIALS` (same message for unknown email and wrong password).
Tokens are signed with `JWT_SECRET` (required env var) and last `ADMIN_SESSION_TTL` (default `12h`);
passwords are stored as bcrypt hashes (`admin_users.password_hash`).

Products list response:
```json
{
  "data": [ { "id": 1, "name": "…", "slug": "…", "sku": "…", "price": 985000, "comparePrice": 1090000,
              "stock": 14, "status": "published", "isFeatured": true,
              "category": { "id": 1, "name": "Home Appliances" },
              "image": null, "imageCount": 0, "createdAt": "…Z", "updatedAt": "…Z" } ],
  "meta": { "page": 1, "limit": 10, "total": 27, "totalPages": 3, "hasNextPage": true, "hasPreviousPage": false }
}
```

### Database schema
- `admin_users` — admin accounts (name, email, password_hash bcrypt, role, is_active) — admin login
- `customers` — storefront accounts (name, email unique, phone, password_hash bcrypt, is_active, created_at)
- `orders` — order_number (e.g. `IKI-20270101-1944`), customer_id (SET NULL), status (`pending|confirmed|processing|shipped|delivered|cancelled`), payment_method (`cod|mpesa|airtel|tigo|card`), payment_status (`unpaid|paid|refunded`), subtotal, shipping_fee, total, shipping_name/phone/email/address/city/notes, timestamps
- `order_items` — order_id (cascade), product_id (SET NULL), name/sku/unit_price/line_total snapshots + quantity
- `categories` — name, slug (unique), description, image, is_active, sort_order, optional `parent_id`
- `products` — category_id, name, slug (unique), sku (unique), short_description, description,
  `price DECIMAL(12,2)`, `compare_price`, `stock`, `status ENUM('draft','published')`, `is_featured`
- `product_images` — product_id (cascade delete), image_path, alt_text, sort_order, is_primary

All DATETIME columns store UTC (`SET time_zone = '+00:00'` on every pooled connection, pool reads with `timezone: 'Z'`).

## 5. Frontend (public landing + admin)

Routes: `/` (public landing) · `/auth/admin/login` (admin sign in) · `/admin` → dashboard, `/admin/products`,
`/admin/categories`, `/admin/orders`, `/admin/customers`, `/admin/settings` (all protected by `RequireAdmin`).

- **Public landing (IKI Group storefront look)** — `src/storefront/*` mirrors the `iki-group-ecommerce`
  home page: IKI topbar (WhatsApp, email, Instagram, TZS, Admin login) → header (IKI logo, rounded yellow
  search with suggestions + category select, cart indicator, Admin login button) → nav row (`All Departments`
  yellow button with a scrollable dropdown listing every department and subcategory, SuperDeals + department
  links + Featured Brands + free-delivery note) → hero grid (departments panel + 3-slide hero slider using
  IKI brand art) → 3 promo tiles → `Special Offer` card (best discount, countdown) + Featured / On Sale /
  New Arrivals tabbed grid → Best Deals block → full `#products` grid (12 per page, Load more, published
  products only) with live search, category and on-sale filters → brand strip → IKI footer with contact
  info, category links, payment icons. Prices use the `Sh 1,100,000` format (`formatSh`), not admin `TSh`.
  All data comes from `/api/v1/storefront/*`; assets live in `frontend/public/storefront/` + `/iki-logo.png`.
  The landing is lazy-loaded (`React.lazy`) so its CSS/JS sits in separate chunks from the admin.
- **Admin login** — split screen with brand panel + email/password form, show/hide password, inline error
  alert on bad credentials, redirects back to the page you originally asked for (`state.from`), and skips the
  form when a valid token already exists. The token lives in `localStorage` (`ecom_admin_token_v1`) and is sent
  as `Authorization: Bearer` by `api/http.ts`; sign out clears it and the query cache.
- **Shell** — `AdminLayout` with a dark sidebar (Dashboard, Products, Categories, Orders, Customers, Settings, all under `/admin/*`), sticky topbar with page title, live API status pill (`/health/ready`, polled every 30 s), signed-in admin name/email and a sign-out button. Sidebar collapses into a slide-over drawer below 1024px.
- **Storefront cart, checkout & account** (`/cart`, `/checkout`, `/account`, `/account/login`, `/account/register`, `/account/orders`, `/account/orders/:id`) —
  - Cart: slide-out-free cart stored in `localStorage` (`iki_cart_v1`) via `CartProvider` (`storefront/cart.tsx`); product
    cards add to cart (disabled when out of stock, clamps to available units, toast feedback), header cart shows live
    count + subtotal, cart page has quantity steppers limited by stock, remove, clear, free-delivery progress note
    (free standard delivery over Sh 500,000, otherwise Sh 15,000 shown) and an estimated total.
  - Checkout: requires a signed-in customer (otherwise a sign-in/create-account prompt keeps `redirect=/checkout`);
    delivery details form (prefilled from the account), standard vs express delivery (Sh 15,000 / Sh 40,000),
    payment method choice (cash on delivery, M-Pesa, Airtel Money, Tigo Pesa, card/bank — prompts sent by the team,
    no card data collected), summary with items and totals; placing the order calls `POST /storefront/orders`,
    clears the cart and lands on the order page with a success banner. Stock/validation errors from the API are
    shown inline (e.g. “Only 3 left of …”).
  - Account: customer login/register (bcrypt + 7-day customer token in `localStorage` `iki_customer_token_v1`,
    completely separate from the admin token), profile card with sign out, orders list (status pills, items, total)
    and an order detail page with a 5-step progress timeline (cancelled orders show a notice), items, totals,
    delivery address and payment status. Storefront guards use `RequireCustomer`.
- **Dashboard** — live counters from the API (total / published / draft products, categories, orders, customers), roadmap + wired checklist, current endpoint list.
- **Products (full CRUD)** — TanStack Query + TanStack Table, fully server-side:
  - pagination (`page`, `limit`) with 10 / 20 / 50 rows per page and Prev/Next pager
  - debounced search (name, SKU, slug), status filter, category filter (subcategories indented)
  - sortable columns (product name, price, stock, created date) via the API's whitelisted sort
  - loading / empty / error states; stale-while-refetch keeps the previous page visible while loading
  - **Add product** opens a modal form: name (auto slug preview), SKU, category (departments with
    subcategories grouped), status (draft / published), price, compare-at price, stock, Featured toggle,
    short description, description and an **image manager**: pick up to 8 images (JPG/PNG/WEBP/GIF,
    5 MB each) with instant previews and per-file validation; new files upload right after the product is
    saved. **Edit** loads the full product detail (description + existing images) and adds make-primary,
    delete-image and add-more images on top of the same fields. Row actions also delete the product behind
    a confirmation dialog. Server validation errors (duplicate SKU/slug, missing price, upload limits) show
    inline in the modal; success notices appear above the toolbar, and the table, storefront queries and
    category counters are invalidated automatically.
- **Categories (full CRUD)** — tree-ordered table (departments followed by their subcategories) with
  parent, slug, published/total products, status, sort order and created date. **Add category** opens a
  modal form (name, auto slug preview, parent select limited to root departments, sort order, Active toggle,
  description) that calls `POST /api/v1/categories` and refreshes the table + storefront queries; row
  actions edit (`PATCH`) and delete (`DELETE`). Delete asks for confirmation and refuses client-side with a
  clear reason when the category still has products or subcategories, mirroring the API's 409s. Created
  categories appear immediately in the storefront `All Departments` dropdown, footer and mobile drawer.
  The 34 IKI categories (5 departments + 29 subcategories) were imported with `npm run categories:import-iki`
  (`api/scripts/import-iki-categories.js`, reads `../iki-group-ecommerce/server/data/categories.json`;
  matches existing rows by slug then name so it is safe to re-run).
- **Orders (admin)** — server-side table of storefront orders (search by order number / customer / phone, status
  filter, sort by date/total/status, pagination). **View** opens a detail dialog with customer + delivery blocks,
  line items, totals, and fulfilment/payment selects: saving calls `PATCH /orders/:id`; cancelling warns that stock
  will be returned (and is blocked afterwards — cancelled orders are final), delivering an unpaid order marks it paid.
- **Customers (admin)** — customer accounts table (avatar initials, email, phone, orders count, total spent, last
  order, join date) with search and sorting; **View** shows contact + activity and the recent orders list.
- **Products stock status** — the products toolbar has a stock filter (All stock / In stock / Low stock ≤ 5 units /
  Out of stock) backed by `stock_status`; the Stock column shows units or “Out of stock”, and the product form label
  explains that stock units = 0 makes the product unbuyable.
- **Products view (eye) + Edit / Delete** — every product row has View (eye), Edit (pencil) and Delete (trash).
  View opens a read-only **Product details** dialog (image gallery with thumbnails, status/featured/category badges,
  price + compare + discount, stock badge, SKU, image count, created/updated, short description, description) with
  an **Edit product** shortcut.
- **Categories → View products** — each category row’s product count is a link with an eye icon to
  `/admin/products?category=<id>`; the products page keeps the category filter in the URL (`?category=`) and
  filtering by a department also matches products in its subcategories (same rule as the storefront).
- **Settings** — placeholder panel describing what will be built next.
- `VITE_API_BASE_URL` can override the default `/api/v1` base URL (public build-time value only).

## 6. Next steps

1. **Store settings** — store profile, currency, delivery/payment settings (currently delivery fees live in code).
2. **Storefront expansion** — dedicated product detail pages, richer category landing pages.
3. **Online payments** — wire M-Pesa / Airtel Money / Tigo Pesa prompts to a payment API (today they are collected on delivery/confirmation).
4. **Auth hardening** — move tokens to httpOnly cookies (or add refresh tokens), add login rate limiting and a change-password screen in Settings.

---

Starter scaffold — demo seed data is for development only and can be replaced with `npm run seed` after editing `api/scripts/seed.js`.
