import { query } from '../db/pool.js';

const BASE = `
  SELECT c.id, c.parent_id, c.name, c.slug, c.description, c.image, c.is_active, c.sort_order,
         c.created_at, c.updated_at,
         (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count,
         (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.status = 'published') AS published_count
  FROM categories c
`;

export async function findAll() {
  return query(`${BASE} ORDER BY c.sort_order ASC, c.name ASC`);
}

/** Only active categories — used by the public storefront. */
export async function findActive() {
  return query(`${BASE} WHERE c.is_active = 1 ORDER BY c.sort_order ASC, c.name ASC`);
}
