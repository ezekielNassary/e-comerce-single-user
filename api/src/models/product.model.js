import { query, execute } from '../db/pool.js';
import { likeParam } from '../utils/pagination.js';

/** Whitelisted columns for ORDER BY (never interpolate user input). */
export const SORT_COLUMNS = {
  created_at: 'p.created_at',
  updated_at: 'p.updated_at',
  name: 'p.name',
  price: 'p.price',
  stock: 'p.stock',
  status: 'p.status',
  featured: 'p.is_featured',
};

function buildWhere({ search, status, categoryId, categoryIds, onSale, featured, stockStatus }) {
  const clauses = [];
  const params = [];

  if (search) {
    clauses.push('(p.name LIKE ? OR p.sku LIKE ? OR p.slug LIKE ?)');
    const like = likeParam(search);
    params.push(like, like, like);
  }
  if (status) {
    clauses.push('p.status = ?');
    params.push(status);
  }
  if (categoryId) {
    clauses.push('p.category_id = ?');
    params.push(categoryId);
  }
  if (Array.isArray(categoryIds)) {
    if (!categoryIds.length) {
      clauses.push('1 = 0');
    } else {
      clauses.push(`p.category_id IN (${categoryIds.map(() => '?').join(', ')})`);
      params.push(...categoryIds);
    }
  }
  if (onSale) clauses.push('p.compare_price IS NOT NULL AND p.compare_price > p.price');
  if (featured) clauses.push('p.is_featured = 1');
  if (stockStatus === 'in_stock') clauses.push('p.stock > 0');
  if (stockStatus === 'out_of_stock') clauses.push('p.stock = 0');
  if (stockStatus === 'low_stock') clauses.push('p.stock > 0 AND p.stock <= 5');
  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

const SELECT = `
  SELECT p.id, p.name, p.slug, p.sku, p.short_description, p.description, p.price, p.compare_price,
         p.stock, p.status, p.is_featured, p.created_at, p.updated_at,
         c.id AS category_id, c.name AS category_name,
         (SELECT pi.image_path FROM product_images pi
           WHERE pi.product_id = p.id
           ORDER BY pi.is_primary DESC, pi.sort_order ASC, pi.id ASC
           LIMIT 1) AS image,
         (SELECT COUNT(*) FROM product_images pi WHERE pi.product_id = p.id) AS image_count
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
`;

export async function findPage({ search, status, categoryId, categoryIds, onSale, featured, stockStatus, limit, offset, sort, order }) {
  const { where, params } = buildWhere({ search, status, categoryId, categoryIds, onSale, featured, stockStatus });
  const column = SORT_COLUMNS[sort] || SORT_COLUMNS.created_at;
  const direction = order === 'ASC' ? 'ASC' : 'DESC';
  const sql = `${SELECT} ${where} ORDER BY ${column} ${direction}, p.id ${direction} LIMIT ? OFFSET ?`;
  return query(sql, [...params, limit, offset]);
}

export async function count({ search, status, categoryId, categoryIds, onSale, featured, stockStatus }) {
  const { where, params } = buildWhere({ search, status, categoryId, categoryIds, onSale, featured, stockStatus });
  const rows = await query(`SELECT COUNT(*) AS total FROM products p ${where}`, params);
  return Number(rows[0]?.total || 0);
}

const UPDATABLE = new Set([
  'category_id', 'name', 'slug', 'sku', 'short_description', 'description',
  'price', 'compare_price', 'stock', 'status', 'is_featured',
]);

export async function findById(id) {
  const rows = await query(`${SELECT} WHERE p.id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

export async function slugTaken(slug, ignoreId = null) {
  const rows = await query('SELECT id FROM products WHERE slug = ? AND id <> ? LIMIT 1', [slug, ignoreId ?? 0]);
  return rows.length > 0;
}

export async function skuTaken(sku, ignoreId = null) {
  const rows = await query('SELECT id FROM products WHERE sku = ? AND id <> ? LIMIT 1', [sku, ignoreId ?? 0]);
  return rows.length > 0;
}

export async function create(fields) {
  const result = await execute(
    `INSERT INTO products (category_id, name, slug, sku, short_description, description, price, compare_price, stock, status, is_featured)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      fields.categoryId ?? null,
      fields.name,
      fields.slug,
      fields.sku ?? null,
      fields.shortDescription ?? null,
      fields.description ?? null,
      fields.price,
      fields.comparePrice ?? null,
      fields.stock ?? 0,
      fields.status ?? 'draft',
      fields.isFeatured ? 1 : 0,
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
    params.push(key === 'is_featured' ? (value ? 1 : 0) : value);
  });
  if (!columns.length) return;
  await execute(`UPDATE products SET ${columns.join(', ')} WHERE id = ?`, [...params, id]);
}

export async function remove(id) {
  await execute('DELETE FROM products WHERE id = ?', [id]);
}

/* ------------------------------ product images ----------------------------- */

const IMAGE_SELECT = `SELECT id, product_id, image_path, alt_text, sort_order, is_primary, created_at FROM product_images`;

export async function findImages(productId) {
  return query(`${IMAGE_SELECT} WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC`, [productId]);
}

export async function findImageById(id) {
  const rows = await query(`${IMAGE_SELECT} WHERE id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

export async function addImage(productId, imagePath, altText = null) {
  const rows = await query(
    'SELECT COUNT(*) AS total, COALESCE(MAX(sort_order), 0) AS max_sort FROM product_images WHERE product_id = ?',
    [productId],
  );
  const total = Number(rows[0]?.total || 0);
  const nextSort = Number(rows[0]?.max_sort || 0) + 1;
  const result = await execute(
    'INSERT INTO product_images (product_id, image_path, alt_text, sort_order, is_primary) VALUES (?, ?, ?, ?, ?)',
    [productId, imagePath, altText, nextSort, total === 0 ? 1 : 0],
  );
  return result.insertId;
}

export async function deleteImage(imageId) {
  await execute('DELETE FROM product_images WHERE id = ?', [imageId]);
}

export async function clearPrimary(productId) {
  await execute('UPDATE product_images SET is_primary = 0 WHERE product_id = ?', [productId]);
}

export async function setPrimary(imageId) {
  await execute('UPDATE product_images SET is_primary = 1 WHERE id = ?', [imageId]);
}

export async function promoteFirstImage(productId) {
  const rows = await query(
    'SELECT id FROM product_images WHERE product_id = ? ORDER BY sort_order ASC, id ASC LIMIT 1',
    [productId],
  );
  if (rows[0]) await execute('UPDATE product_images SET is_primary = 1 WHERE id = ?', [rows[0].id]);
}
