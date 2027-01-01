import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import * as customerModel from '../models/customer.model.js';
import * as orderModel from '../models/order.model.js';
import { ApiError } from '../utils/ApiError.js';
import { buildMeta, parsePagination, parseSort } from '../utils/pagination.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9][0-9\s-]{6,19}$/;
const BCRYPT_ROUNDS = 10;
const SORTABLE = Object.keys(customerModel.CUSTOMER_SORT_COLUMNS);

const toIso = (value) => (value instanceof Date ? value.toISOString() : value ?? null);

export function publicCustomer(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    isActive: row.is_active === undefined ? true : Boolean(row.is_active),
    createdAt: toIso(row.created_at),
  };
}

function mapCustomerRow(row) {
  return {
    ...publicCustomer(row),
    ordersCount: Number(row.orders_count || 0),
    totalSpent: Number(row.total_spent || 0),
    lastOrderAt: toIso(row.last_order_at),
  };
}

/* -------------------------- customer authentication ------------------------ */

function signToken(customer) {
  return jwt.sign(
    { sub: customer.id, role: 'customer', scope: 'customer', email: customer.email },
    config.jwtSecret,
    { expiresIn: config.customerSessionTtl, issuer: 'ecom-api' },
  );
}

function cleanName(raw) {
  const name = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 120) {
    throw ApiError.validation('Your name is required (2–120 characters).', { field: 'name' });
  }
  return name;
}

function cleanPhone(raw, { required = false } = {}) {
  const phone = raw === undefined || raw === null ? '' : String(raw).trim().replace(/\s+/g, ' ');
  if (!phone) {
    if (required) throw ApiError.validation('Phone number is required.', { field: 'phone' });
    return null;
  }
  if (!PHONE_RE.test(phone)) throw ApiError.validation('Enter a valid phone number (e.g. 0712 345 678).', { field: 'phone' });
  return phone;
}

function cleanEmail(raw) {
  const email = String(raw ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 190) {
    throw ApiError.validation('Enter a valid email address.', { field: 'email' });
  }
  return email;
}

/** POST /api/v1/auth/customer/register */
export async function registerCustomer(payload = {}) {
  const name = cleanName(payload.name);
  const email = cleanEmail(payload.email);
  const phone = cleanPhone(payload.phone);
  const password = String(payload.password ?? '');
  if (password.length < 8 || password.length > 100) {
    throw ApiError.validation('Password must be at least 8 characters long.', { field: 'password' });
  }
  if (await customerModel.emailTaken(email)) {
    throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists. Try signing in instead.', { field: 'email' });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const id = await customerModel.create({ name, email, phone, passwordHash });
  const row = await customerModel.findByIdWithHash(id);
  return {
    token: signToken(row),
    tokenType: 'Bearer',
    expiresIn: config.customerSessionTtl,
    user: publicCustomer(row),
  };
}

/** POST /api/v1/auth/customer/login */
export async function loginCustomer(payload = {}) {
  const email = String(payload.email ?? '').trim().toLowerCase();
  const password = String(payload.password ?? '');
  if (!EMAIL_RE.test(email) || !password) {
    throw ApiError.validation('A valid email and password are required.');
  }

  const row = await customerModel.findByEmailWithHash(email);
  if (!row || !row.is_active) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }
  const ok = await bcrypt.compare(password, row.password_hash);
  if (!ok) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');

  return {
    token: signToken(row),
    tokenType: 'Bearer',
    expiresIn: config.customerSessionTtl,
    user: publicCustomer(row),
  };
}

/** Verify a customer bearer token → active customer row (or throw 401). */
export async function authenticateCustomerToken(token) {
  if (!token) throw ApiError.unauthorized('Please sign in to your account first');

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { issuer: 'ecom-api' });
  } catch (err) {
    if (err && err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'TOKEN_EXPIRED', 'Your session has expired, please sign in again');
    }
    throw new ApiError(401, 'INVALID_TOKEN', 'Invalid session token, please sign in again');
  }

  if (payload.scope !== 'customer') {
    throw new ApiError(401, 'INVALID_TOKEN', 'Invalid session token, please sign in again');
  }

  const customer = await customerModel.findById(payload.sub);
  if (!customer || !customer.is_active) {
    throw ApiError.unauthorized('This account is no longer active');
  }
  return customer;
}

/* ------------------------------- admin views ------------------------------- */

export async function listCustomers(queryParams = {}) {
  const { page, limit, offset } = parsePagination(queryParams, { defaultLimit: 10, maxLimit: 100 });
  const { sort, order } = parseSort(queryParams, SORTABLE, 'created_at');
  const filters = {
    search: typeof queryParams.search === 'string' ? queryParams.search.trim().slice(0, 120) : '',
  };

  const [rows, total] = await Promise.all([
    customerModel.findPage({ ...filters, limit, offset, sort, order }),
    customerModel.count(filters),
  ]);

  return { data: rows.map(mapCustomerRow), meta: buildMeta({ page, limit, total }) };
}

export async function getCustomer(rawId) {
  const id = Number.parseInt(rawId, 10);
  if (!Number.isFinite(id) || id <= 0) throw ApiError.notFound('Customer not found');
  const row = await customerModel.findById(id);
  if (!row) throw ApiError.notFound(`Customer #${id} was not found`);

  const orders = await orderModel.findRecentForCustomer(id, 20);
  return {
    data: {
      ...mapCustomerRow(row),
      orders: orders.map((order) => ({
        id: order.id,
        orderNumber: order.order_number,
        status: order.status,
        paymentStatus: order.payment_status,
        total: Number(order.total),
        itemCount: Number(order.item_count || 0),
        createdAt: toIso(order.created_at),
      })),
    },
  };
}
