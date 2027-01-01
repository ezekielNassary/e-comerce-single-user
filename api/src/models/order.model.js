import { query } from '../db/pool.js';
import { likeParam } from '../utils/pagination.js';

export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
export const PAYMENT_METHODS = ['cod', 'mpesa', 'airtel', 'tigo', 'card'];
export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'];
export const DELIVERY_METHODS = ['standard', 'express'];

export const ORDER_SORT_COLUMNS = {
  created_at: 'o.created_at',
  total: 'o.total',
  status: 'o.status',
  order_number: 'o.order_number',
};

const BASE = `
  SELECT o.id, o.order_number, o.customer_id, o.status, o.payment_method, o.payment_status,
         o.subtotal, o.shipping_fee, o.total, o.shipping_name, o.shipping_phone, o.shipping_email,
         o.shipping_address, o.shipping_city, o.shipping_notes, o.created_at, o.updated_at,
         c.name AS customer_name, c.email AS customer_email, c.phone AS customer_phone,
         (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
         (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi WHERE oi.order_id = o.id) AS units_count
  FROM orders o
  LEFT JOIN customers c ON c.id = o.customer_id
`;

function buildWhere({ search, status, customerId }) {
  const clauses = [];
  const params = [];

  if (search) {
    clauses.push('(o.order_number LIKE ? OR c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR o.shipping_phone LIKE ?)');
    const like = likeParam(search);
    params.push(like, like, like, like, like);
  }
  if (status) {
    clauses.push('o.status = ?');
    params.push(status);
  }
  if (customerId) {
    clauses.push('o.customer_id = ?');
    params.push(customerId);
  }
  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

export async function findPage({ search, status, customerId, limit, offset, sort, order }) {
  const { where, params } = buildWhere({ search, status, customerId });
  const column = ORDER_SORT_COLUMNS[sort] || ORDER_SORT_COLUMNS.created_at;
  const direction = order === 'ASC' ? 'ASC' : 'DESC';
  return query(`${BASE} ${where} ORDER BY ${column} ${direction}, o.id ${direction} LIMIT ? OFFSET ?`, [
    ...params, limit, offset,
  ]);
}

export async function count({ search, status, customerId }) {
  const { where, params } = buildWhere({ search, status, customerId });
  const rows = await query(
    `SELECT COUNT(*) AS total FROM orders o LEFT JOIN customers c ON c.id = o.customer_id ${where}`,
    params,
  );
  return Number(rows[0]?.total || 0);
}

export async function findById(id) {
  const rows = await query(`${BASE} WHERE o.id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

export async function findByIdForCustomer(id, customerId) {
  const rows = await query(`${BASE} WHERE o.id = ? AND o.customer_id = ? LIMIT 1`, [id, customerId]);
  return rows[0] || null;
}

export async function findItems(orderId) {
  return query(
    `SELECT id, order_id, product_id, name, sku, unit_price, quantity, line_total, created_at
     FROM order_items WHERE order_id = ? ORDER BY id ASC`,
    [orderId],
  );
}

/** All orders for one customer, newest first (used by the account area + admin customer view). */
export async function findByCustomer(customerId) {
  return query(`${BASE} WHERE o.customer_id = ? ORDER BY o.created_at DESC, o.id DESC`, [customerId]);
}

/** Recent orders for the admin customer detail modal (with item summaries). */
export async function findRecentForCustomer(customerId, limit = 10) {
  return query(`${BASE} WHERE o.customer_id = ? ORDER BY o.created_at DESC, o.id DESC LIMIT ?`, [customerId, limit]);
}

/** Items for many orders at once, grouped by order_id. */
export async function findItemsForOrders(orderIds) {
  if (!orderIds.length) return [];
  return query(
    `SELECT id, order_id, product_id, name, sku, unit_price, quantity, line_total, created_at
     FROM order_items WHERE order_id IN (${orderIds.map(() => '?').join(', ')}) ORDER BY id ASC`,
    orderIds,
  );
}
