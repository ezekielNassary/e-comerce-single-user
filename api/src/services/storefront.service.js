import * as productModel from '../models/product.model.js';
import * as categoryModel from '../models/category.model.js';
import { mapProduct } from './product.service.js';
import { buildMeta, parsePagination, parseSort } from '../utils/pagination.js';

const STOREFRONT_SORTABLE = ['created_at', 'name', 'price', 'featured'];
const TRUE_VALUES = new Set(['1', 'true', 'yes', 'on']);

const toIso = (value) => (value instanceof Date ? value.toISOString() : value ?? null);
const isTruthy = (value) => TRUE_VALUES.has(String(value ?? '').toLowerCase());

/**
 * Public product list — only PUBLISHED products, no drafts, whatever the query says.
 * Supported filters: search, category (slug) or category_id (includes subcategories),
 * on_sale=1, featured=1; sort: created_at | name | price | featured.
 */
export async function listPublishedProducts(queryParams = {}) {
  const { page, limit, offset } = parsePagination(queryParams, { defaultLimit: 8, maxLimit: 60 });
  const { sort, order } = parseSort(queryParams, STOREFRONT_SORTABLE, 'created_at');

  const rawCategoryId = Number.parseInt(queryParams.category_id, 10);
  const rawCategorySlug = typeof queryParams.category === 'string' ? queryParams.category.trim().slice(0, 120) : '';
  let categoryIds = null;

  if ((Number.isFinite(rawCategoryId) && rawCategoryId > 0) || rawCategorySlug) {
    const category = Number.isFinite(rawCategoryId) && rawCategoryId > 0
      ? await categoryModel.findById(rawCategoryId)
      : await categoryModel.findBySlug(rawCategorySlug);

    if (!category) {
      categoryIds = []; // unknown category → empty result, never the whole catalogue
    } else {
      const children = await categoryModel.findChildren(category.id);
      categoryIds = [category.id, ...children.map((child) => child.id)];
    }
  }

  const filters = {
    search: typeof queryParams.search === 'string' ? queryParams.search.trim().slice(0, 120) : '',
    status: 'published',
    onSale: isTruthy(queryParams.on_sale),
    featured: isTruthy(queryParams.featured),
    categoryIds,
  };

  const [rows, total] = await Promise.all([
    productModel.findPage({ ...filters, limit, offset, sort, order }),
    productModel.count(filters),
  ]);

  return { data: rows.map(mapProduct), meta: buildMeta({ page, limit, total }) };
}

/** Public category list — active categories (flat, with parentId) + published product counts. */
export async function listStorefrontCategories() {
  const rows = await categoryModel.findActive();
  return {
    data: rows.map((row) => ({
      id: row.id,
      parentId: row.parent_id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      image: row.image,
      productCount: Number(row.published_count || 0),
      sortOrder: row.sort_order,
      createdAt: toIso(row.created_at),
    })),
  };
}
