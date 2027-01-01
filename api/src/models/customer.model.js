import { query, execute } from '../db/pool.js';
import { likeParam } from '../utils/pagination.js';

export const CUSTOMER_SORT_COLUMNS = {
  created_at: 'c.created_at',
  name: 'c.name',
  orders_count: 'orders_count',
  total_spent: 'total_spent',
};

const BASE = `
  SELECT c.id, c.name, c.email, c.phone, c.is_active, c.created_at, c.updated_at,
         (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id) AS orders_count,
         (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.customer_id = c.id AND o.status <> 'cancelled') AS total_spent,
         (SELECT MAX(o.created_at) FROM orders o WHERE o.customer_id = c.id) AS last_order_at
  FROM customers c
`;

function buildWhere({ search }) {
  if (!search) return { where: '', params: [] };
  const like = likeParam(search);
  return {
    where: 'WHERE (c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ?)',
    params: [like, like, like],
  };
}

export async function findPage({ search, limit, offset, sort, order }) {
  const { where, params } = buildWhere({ search });
  const column = CUSTOMER_SORT_COLUMNS[sort] || CUSTOMER_SORT_COLUMNS.created_at;
  const direction = order === 'ASC' ? 'ASC' : 'DESC';
  const sql = `${BASE} ${where} ORDER BY ${column} ${direction}, c.id ${direction} LIMIT ? OFFSET ?`;
  return query(sql, [...params, limit, offset]);
}

export async function count({ search }) {
  const { where, params } = buildWhere({ search });
  const rows = await query(`SELECT COUNT(*) AS total FROM customers c ${where}`, params);
  return Number(rows[0]?.total || 0);
}

export async function findById(id) {
  const rows = await query(`${BASE} WHERE c.id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

export async function findByEmailWithHash(email) {
  const rows = await query(
    'SELECT id, name, email, phone, password_hash, is_active, created_at, updated_at FROM customers WHERE email = ? LIMIT 1',
    [email],
  );
  return rows[0] || null;
}

export async function findByIdWithHash(id) {
  const rows = await query(
    'SELECT id, name, email, phone, password_hash, is_active, created_at, updated_at FROM customers WHERE id = ? LIMIT 1',
    [id],
  );
  return rows[0] || null;
}

export async function emailTaken(email) {
  const rows = await query('SELECT id FROM customers WHERE email = ? LIMIT 1', [email]);
  return rows.length > 0;
}

export async function create({ name, email, phone, passwordHash }) {
  const result = await execute(
    'INSERT INTO customers (name, email, phone, password_hash, is_active) VALUES (?, ?, ?, ?, 1)',
    [name, email, phone ?? null, passwordHash],
  );
  return result.insertId;
}
