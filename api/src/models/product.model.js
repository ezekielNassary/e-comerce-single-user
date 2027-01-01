import { query } from '../db/pool.js';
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

function buildWhere({ search, status, categoryId, categoryIds, onSale, featured }) {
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
  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

const SELECT = `
  SELECT p.id, p.name, p.slug, p.sku, p.short_description, p.price, p.compare_price,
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

export async function findPage({ search, status, categoryId, categoryIds, onSale, featured, limit, offset, sort, order }) {
  const { where, params } = buildWhere({ search, status, categoryId, categoryIds, onSale, featured });
  const column = SORT_COLUMNS[sort] || SORT_COLUMNS.created_at;
  const direction = order === 'ASC' ? 'ASC' : 'DESC';
  const sql = `${SELECT} ${where} ORDER BY ${column} ${direction}, p.id ${direction} LIMIT ? OFFSET ?`;
  return query(sql, [...params, limit, offset]);
}

export async function count({ search, status, categoryId, categoryIds, onSale, featured }) {
  const { where, params } = buildWhere({ search, status, categoryId, categoryIds, onSale, featured });
  const rows = await query(`SELECT COUNT(*) AS total FROM products p ${where}`, params);
  return Number(rows[0]?.total || 0);
}
