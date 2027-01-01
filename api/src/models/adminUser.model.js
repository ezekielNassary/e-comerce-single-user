import { query, execute } from '../db/pool.js';

export async function findByEmail(email) {
  const rows = await query(
    `SELECT id, name, email, password_hash, role, is_active, created_at, updated_at
     FROM admin_users WHERE email = ? LIMIT 1`,
    [email],
  );
  return rows[0] || null;
}

export async function findById(id) {
  const rows = await query(
    `SELECT id, name, email, password_hash, role, is_active, created_at, updated_at
     FROM admin_users WHERE id = ? LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

export async function countAll() {
  const rows = await query('SELECT COUNT(*) AS total FROM admin_users');
  return Number(rows[0]?.total || 0);
}

export async function create({ name, email, passwordHash, role = 'admin' }) {
  const result = await execute(
    'INSERT INTO admin_users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)',
    [name, email, passwordHash, role],
  );
  return result.insertId;
}

export async function updatePassword(id, passwordHash) {
  await execute('UPDATE admin_users SET password_hash = ?, is_active = 1 WHERE id = ?', [passwordHash, id]);
}
