import * as productModel from '../models/product.model.js';
import { buildMeta, parsePagination, parseSort } from '../utils/pagination.js';

const SORTABLE = Object.keys(productModel.SORT_COLUMNS);

const toIso = (value) => (value instanceof Date ? value.toISOString() : value ?? null);

export function mapProduct(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    shortDescription: row.short_description,
    price: Number(row.price),
    comparePrice: row.compare_price === null ? null : Number(row.compare_price),
    stock: row.stock,
    status: row.status,
    isFeatured: Boolean(row.is_featured),
    category: row.category_id ? { id: row.category_id, name: row.category_name } : null,
    image: row.image || null,
    imageCount: Number(row.image_count || 0),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export async function listProducts(queryParams = {}) {
  const { page, limit, offset } = parsePagination(queryParams, { defaultLimit: 10, maxLimit: 100 });
  const { sort, order } = parseSort(queryParams, SORTABLE, 'created_at');

  const filters = {
    search: typeof queryParams.search === 'string' ? queryParams.search.trim().slice(0, 120) : '',
    status: ['draft', 'published'].includes(queryParams.status) ? queryParams.status : '',
    categoryId: Number.parseInt(queryParams.category_id, 10) || null,
  };

  const [rows, total] = await Promise.all([
    productModel.findPage({ ...filters, limit, offset, sort, order }),
    productModel.count(filters),
  ]);

  return { data: rows.map(mapProduct), meta: buildMeta({ page, limit, total }) };
}
