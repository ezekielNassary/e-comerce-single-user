import { query, execute } from '../db/pool.js';

const BASE = `
  SELECT c.id, c.parent_id, c.name, c.slug, c.description, c.image, c.is_active, c.sort_order,
         c.created_at, c.updated_at,
         (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count,
         (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.status = 'published') AS published_count
  FROM categories c
`;

const UPDATABLE = new Set(['name', 'slug', 'description', 'image', 'parent_id', 'is_active', 'sort_order']);

export async function findAll() {
  return query(`${BASE} ORDER BY c.sort_order ASC, c.name ASC`);
}

/** Only active categories — used by the public storefront. */
export async function findActive() {
  return query(`${BASE} WHERE c.is_active = 1 ORDER BY c.sort_order ASC, c.name ASC`);
}

export async function findById(id) {
  const rows = await query(`${BASE} WHERE c.id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

export async function findBySlug(slug) {
  const rows = await query(`${BASE} WHERE c.slug = ? LIMIT 1`, [slug]);
  return rows[0] || null;
}

export async function findChildren(parentId) {
  return query(`${BASE} WHERE c.parent_id = ? ORDER BY c.sort_order ASC, c.name ASC`, [parentId]);
}

export async function slugTaken(slug, ignoreId = null) {
  const rows = await query('SELECT id FROM categories WHERE slug = ? AND id <> ? LIMIT 1', [slug, ignoreId ?? 0]);
  return rows.length > 0;
}

export async function countProducts(id) {
  const rows = await query('SELECT COUNT(*) AS total FROM products WHERE category_id = ?', [id]);
  return Number(rows[0]?.total || 0);
}

export async function create(fields) {
  const result = await execute(
    `INSERT INTO categories (name, slug, description, image, parent_id, is_active, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      fields.name,
      fields.slug,
      fields.description ?? null,
      fields.image ?? null,
      fields.parentId ?? null,
      fields.isActive ? 1 : 0,
      fields.sortOrder ?? 0,
    ],
  );
  return result.insertId;
}

export async function update(id, fields) {
  const columns = [];
  const params = [];
  Object.entries(fields).forEach(([key, value]) => {
    if (!UPDATABLE.has(key)) return;
    columns.push(`${key} = ?`);
    params.push(key === 'is_active' ? (value ? 1 : 0) : value);
  });
  if (!columns.length) return;
  await execute(`UPDATE categories SET ${columns.join(', ')} WHERE id = ?`, [...params, id]);
}

export async function remove(id) {
  await execute('DELETE FROM categories WHERE id = ?', [id]);
}
