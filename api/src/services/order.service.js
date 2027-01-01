import { getPool } from '../db/pool.js';
import * as orderModel from '../models/order.model.js';
import { ApiError } from '../utils/ApiError.js';
import { buildMeta, parsePagination, parseSort } from '../utils/pagination.js';

const SORTABLE = Object.keys(orderModel.ORDER_SORT_COLUMNS);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9][0-9\s-]{6,19}$/;

/** Delivery pricing (kept in sync with the storefront copy in src/storefront/site.ts). */
export const DELIVERY = {
  freeThreshold: 500000,
  standard: 15000,
  express: 40000,
};

const toIso = (value) => (value instanceof Date ? value.toISOString() : value ?? null);
const round2 = (value) => Math.round(Number(value) * 100) / 100;

export function shippingFeeFor(deliveryMethod, subtotal) {
  if (deliveryMethod === 'express') return DELIVERY.express;
  return subtotal >= DELIVERY.freeThreshold ? 0 : DELIVERY.standard;
}

export function mapOrderItem(row) {
  return {
    id: row.id,
    orderId: row.order_id,
    productId: row.product_id,
    name: row.name,
    sku: row.sku,
    unitPrice: Number(row.unit_price),
    quantity: Number(row.quantity),
    lineTotal: Number(row.line_total),
  };
}

export function mapOrder(row, items = []) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    subtotal: Number(row.subtotal),
    shippingFee: Number(row.shipping_fee),
    total: Number(row.total),
    customer: row.customer_id
      ? { id: row.customer_id, name: row.customer_name, email: row.customer_email, phone: row.customer_phone }
      : null,
    shipping: {
      name: row.shipping_name,
      phone: row.shipping_phone,
      email: row.shipping_email,
      address: row.shipping_address,
      city: row.shipping_city,
      notes: row.shipping_notes,
    },
    itemCount: Number(row.item_count || items.length),
    unitsCount: Number(row.units_count || items.reduce((sum, item) => sum + item.quantity, 0)),
    items: items.map(mapOrderItem),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

/* ------------------------------- validation -------------------------------- */

function parseId(raw, field = 'id') {
  const id = Number.parseInt(raw, 10);
  if (!Number.isFinite(id) || id <= 0) throw ApiError.validation(`Invalid ${field}.`, { field });
  return id;
}

function cleanText(raw, field, label, { min = 1, max = 255, required = true } = {}) {
  const text = raw === undefined || raw === null ? '' : String(raw).trim().replace(/\s+/g, ' ');
  if (!text) {
    if (required) throw ApiError.validation(`${label} is required.`, { field });
    return null;
  }
  if (text.length < min || text.length > max) {
    throw ApiError.validation(`${label} must be ${min}–${max} characters.`, { field });
  }
  return text;
}

/** Validate + merge requested cart lines: [{ product_id, quantity }]. */
function normalizeItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw ApiError.validation('Your cart is empty.', { field: 'items' });
  }
  if (rawItems.length > 50) {
    throw ApiError.validation('An order can contain at most 50 different products.', { field: 'items' });
  }

  const merged = new Map();
  rawItems.forEach((item, index) => {
    const productId = Number.parseInt(item?.product_id ?? item?.productId, 10);
    const quantity = Number.parseInt(item?.quantity, 10);
    if (!Number.isFinite(productId) || productId <= 0) {
      throw ApiError.validation(`Item ${index + 1} has an invalid product.`, { field: 'items' });
    }
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 999) {
      throw ApiError.validation(`Item ${index + 1} has an invalid quantity.`, { field: 'items' });
    }
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  });

  return [...merged.entries()]
    .map(([productId, quantity]) => ({ productId, quantity: Math.min(quantity, 999) }))
    .sort((a, b) => a.productId - b.productId);
}

function normalizeShipping(payload = {}) {
  const method = String(payload.delivery_method ?? payload.deliveryMethod ?? 'standard').toLowerCase();
  const paymentMethod = String(payload.payment_method ?? payload.paymentMethod ?? 'cod').toLowerCase();
  if (!orderModel.DELIVERY_METHODS.includes(method)) {
    throw ApiError.validation('Choose a valid delivery method.', { field: 'delivery_method' });
  }
  if (!orderModel.PAYMENT_METHODS.includes(paymentMethod)) {
    throw ApiError.validation('Choose a valid payment method.', { field: 'payment_method' });
  }

  const name = cleanText(payload.name, 'name', 'Full name', { min: 2, max: 120 });
  const phoneRaw = payload.phone === undefined || payload.phone === null ? '' : String(payload.phone).trim().replace(/\s+/g, ' ');
  if (!PHONE_RE.test(phoneRaw)) throw ApiError.validation('Enter a valid phone number (e.g. 0712 345 678).', { field: 'phone' });
  const emailRaw = payload.email === undefined || payload.email === null ? '' : String(payload.email).trim().toLowerCase();
  if (emailRaw && !EMAIL_RE.test(emailRaw)) throw ApiError.validation('Enter a valid email address.', { field: 'email' });
  const address = cleanText(payload.address, 'address', 'Delivery address', { min: 5, max: 255 });
  const city = cleanText(payload.city, 'city', 'City / town', { min: 2, max: 120 });
  const notes = cleanText(payload.notes, 'notes', 'Delivery notes', { min: 0, max: 500, required: false });

  return {
    deliveryMethod: method,
    paymentMethod,
    name,
    phone: phoneRaw,
    email: emailRaw || null,
    address,
    city,
    notes,
  };
}

async function generateOrderNumber(conn) {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = String(Math.floor(1000 + Math.random() * 9000));
    const candidate = `IKI-${datePart}-${suffix}`;
    const [rows] = await conn.query('SELECT id FROM orders WHERE order_number = ? LIMIT 1', [candidate]);
    if (rows.length === 0) return candidate;
  }
  // Extremely unlikely fallback: time based suffix
  return `IKI-${Date.now().toString(36).toUpperCase()}`;
}

/* --------------------------- storefront checkout --------------------------- */

/**
 * POST /api/v1/storefront/orders — create an order for the signed-in customer.
 * Locks the product rows, validates published status + stock, writes snapshots,
 * decrements stock and commits atomically (any problem → nothing is written).
 */
export async function createOrder(customerId, payload = {}) {
  const items = normalizeItems(payload.items);
  // delivery_method / payment_method may arrive at the top level or inside `shipping`.
  const shippingInput = { ...(payload.shipping || {}) };
  if (shippingInput.delivery_method === undefined && shippingInput.deliveryMethod === undefined) {
    shippingInput.delivery_method = payload.delivery_method ?? payload.deliveryMethod;
  }
  if (shippingInput.payment_method === undefined && shippingInput.paymentMethod === undefined) {
    shippingInput.payment_method = payload.payment_method ?? payload.paymentMethod;
  }
  const shipping = normalizeShipping(shippingInput);
  const conn = await getPool().getConnection();

  try {
    await conn.beginTransaction();

    const ids = items.map((item) => item.productId);
    const [productRows] = await conn.query(
      `SELECT p.id, p.name, p.sku, p.price, p.stock, p.status
       FROM products p WHERE p.id IN (${ids.map(() => '?').join(', ')}) FOR UPDATE`,
      ids,
    );
    const byId = new Map(productRows.map((row) => [row.id, row]));

    const problems = [];
    const lines = [];
    for (const item of items) {
      const product = byId.get(item.productId);
      if (!product || product.status !== 'published') {
        problems.push({ productId: item.productId, name: product?.name ?? null, reason: 'unavailable' });
        continue;
      }
      const available = Number(product.stock);
      if (available < item.quantity) {
        problems.push({ productId: product.id, name: product.name, reason: 'insufficient_stock', available, requested: item.quantity });
        continue;
      }
      const unitPrice = Number(product.price);
      lines.push({
        productId: product.id,
        name: product.name,
        sku: product.sku,
        unitPrice,
        quantity: item.quantity,
        lineTotal: round2(unitPrice * item.quantity),
      });
    }

    if (problems.length > 0) {
      await conn.rollback();
      const message = problems
        .map((problem) => (problem.reason === 'unavailable'
          ? `${problem.name ?? `Product #${problem.productId}`} is no longer available`
          : `Only ${problem.available} left of ${problem.name}`))
        .join('; ');
      throw new ApiError(409, 'STOCK_PROBLEM', message, { items: problems });
    }

    const subtotal = round2(lines.reduce((sum, line) => sum + line.lineTotal, 0));
    const fee = shippingFeeFor(shipping.deliveryMethod, subtotal);
    const total = round2(subtotal + fee);
    const orderNumber = await generateOrderNumber(conn);

    const [orderResult] = await conn.execute(
      `INSERT INTO orders
        (order_number, customer_id, status, payment_method, payment_status, subtotal, shipping_fee, total,
         shipping_name, shipping_phone, shipping_email, shipping_address, shipping_city, shipping_notes)
       VALUES (?, ?, 'pending', ?, 'unpaid', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderNumber, customerId, shipping.paymentMethod, subtotal, fee, total,
        shipping.name, shipping.phone, shipping.email, shipping.address, shipping.city, shipping.notes,
      ],
    );
    const orderId = orderResult.insertId;

    for (const line of lines) {
      await conn.execute(
        `INSERT INTO order_items (order_id, product_id, name, sku, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [orderId, line.productId, line.name, line.sku, line.unitPrice, line.quantity, line.lineTotal],
      );
      await conn.execute('UPDATE products SET stock = stock - ? WHERE id = ?', [line.quantity, line.productId]);
    }

    await conn.commit();
    return getCustomerOrder(customerId, orderId);
  } catch (err) {
    try { await conn.rollback(); } catch { /* ignore */ }
    throw err;
  } finally {
    conn.release();
  }
}

/* ------------------------------ customer views ----------------------------- */

export async function getCustomerOrder(customerId, rawOrderId) {
  const id = parseId(rawOrderId);
  const row = await orderModel.findByIdForCustomer(id, customerId);
  if (!row) throw ApiError.notFound('Order not found');
  const items = await orderModel.findItems(id);
  return { data: mapOrder(row, items) };
}

export async function listCustomerOrders(customerId, queryParams = {}) {
  const { page, limit } = parsePagination(queryParams, { defaultLimit: 20, maxLimit: 50 });
  const rows = await orderModel.findByCustomer(customerId);
  const total = rows.length;
  const pageRows = rows.slice((page - 1) * limit, page * limit);
  const items = await orderModel.findItemsForOrders(pageRows.map((row) => row.id));
  const grouped = new Map();
  items.forEach((item) => {
    if (!grouped.has(item.order_id)) grouped.set(item.order_id, []);
    grouped.get(item.order_id).push(item);
  });

  return {
    data: pageRows.map((row) => mapOrder(row, grouped.get(row.id) || [])),
    meta: buildMeta({ page, limit, total }),
  };
}

/* -------------------------------- admin views ------------------------------ */

export async function listOrders(queryParams = {}) {
  const { page, limit, offset } = parsePagination(queryParams, { defaultLimit: 10, maxLimit: 100 });
  const { sort, order } = parseSort(queryParams, SORTABLE, 'created_at');
  const filters = {
    search: typeof queryParams.search === 'string' ? queryParams.search.trim().slice(0, 120) : '',
    status: orderModel.ORDER_STATUSES.includes(queryParams.status) ? queryParams.status : '',
  };

  const [rows, total] = await Promise.all([
    orderModel.findPage({ ...filters, limit, offset, sort, order }),
    orderModel.count(filters),
  ]);

  return { data: rows.map((row) => mapOrder(row)), meta: buildMeta({ page, limit, total }) };
}

export async function getOrder(rawId) {
  const id = parseId(rawId);
  const row = await orderModel.findById(id);
  if (!row) throw ApiError.notFound(`Order #${id} was not found`);
  const items = await orderModel.findItems(id);
  return { data: mapOrder(row, items) };
}

/**
 * PATCH /api/v1/orders/:id — update fulfilment status and/or payment status.
 * Cancelling restocks every line item (once — cancelled orders cannot be reopened);
 * delivering an unpaid order marks it paid.
 */
export async function updateOrder(rawId, payload = {}) {
  const id = parseId(rawId);
  const existing = await orderModel.findById(id);
  if (!existing) throw ApiError.notFound(`Order #${id} was not found`);

  const nextStatus = payload.status === undefined ? undefined : String(payload.status).toLowerCase();
  if (nextStatus !== undefined && !orderModel.ORDER_STATUSES.includes(nextStatus)) {
    throw ApiError.validation('Unknown order status.', { field: 'status' });
  }
  const requestedPayment = payload.payment_status === undefined ? undefined : String(payload.payment_status).toLowerCase();
  if (requestedPayment !== undefined && !orderModel.PAYMENT_STATUSES.includes(requestedPayment)) {
    throw ApiError.validation('Unknown payment status.', { field: 'payment_status' });
  }

  if (nextStatus !== undefined && existing.status === 'cancelled' && nextStatus !== 'cancelled') {
    throw new ApiError(409, 'ORDER_CANCELLED', 'Cancelled orders cannot be reopened — create a new order instead.');
  }

  const cancelling = nextStatus === 'cancelled' && existing.status !== 'cancelled';
  let nextPayment = requestedPayment;
  if (cancelling && nextPayment === undefined && existing.payment_status === 'paid') nextPayment = 'refunded';
  if (nextStatus === 'delivered' && nextPayment === undefined && existing.payment_status === 'unpaid') nextPayment = 'paid';

  if (nextStatus === undefined && nextPayment === undefined) return getOrder(id);

  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    if (cancelling) {
      const [items] = await conn.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [id]);
      for (const item of items) {
        if (item.product_id) {
          await conn.execute('UPDATE products SET stock = stock + ? WHERE id = ?', [Number(item.quantity), item.product_id]);
        }
      }
    }

    const fields = [];
    const params = [];
    if (nextStatus !== undefined) { fields.push('status = ?'); params.push(nextStatus); }
    if (nextPayment !== undefined) { fields.push('payment_status = ?'); params.push(nextPayment); }
    await conn.execute(`UPDATE orders SET ${fields.join(', ')} WHERE id = ?`, [...params, id]);
    await conn.commit();
  } catch (err) {
    try { await conn.rollback(); } catch { /* ignore */ }
    throw err;
  } finally {
    conn.release();
  }

  return getOrder(id);
}
