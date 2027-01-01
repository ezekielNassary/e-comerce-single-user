import * as productModel from '../models/product.model.js';
import * as categoryModel from '../models/category.model.js';
import { mapProduct } from './product.service.js';
import { buildMeta, parsePagination, parseSort } from '../utils/pagination.js';

const STOREFRONT_SORTABLE = ['created_at', 'name', 'price'];

const toIso = (value) => (value instanceof Date ? value.toISOString() : value ?? null);

/**
 * Public product list — only PUBLISHED products, no drafts, whatever the query says.
 */
export async function listPublishedProducts(queryParams = {}) {
  const { page, limit, offset } = parsePagination(queryParams, { defaultLimit: 8, maxLimit: 48 });
  const { sort, order } = parseSort(queryParams, STOREFRONT_SORTABLE, 'created_at');

  const filters = {
    search: typeof queryParams.search === 'string' ? queryParams.search.trim().slice(0, 120) : '',
    status: 'published',
    categoryId: Number.parseInt(queryParams.category_id, 10) || null,
  };

  const [rows, total] = await Promise.all([
    productModel.findPage({ ...filters, limit, offset, sort, order }),
    productModel.count(filters),
  ]);

  return { data: rows.map(mapProduct), meta: buildMeta({ page, limit, total }) };
}

/** Public category list — active categories with published product counts. */
export async function listStorefrontCategories() {
  const rows = await categoryModel.findActive();
  return {
    data: rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      image: row.image,
      productCount: Number(row.published_count || 0),
      createdAt: toIso(row.created_at),
    })),
  };
}
