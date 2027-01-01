import * as categoryModel from '../models/category.model.js';

const toIso = (value) => (value instanceof Date ? value.toISOString() : value ?? null);

function mapCategory(row) {
  return {
    id: row.id,
    parentId: row.parent_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    image: row.image,
    isActive: Boolean(row.is_active),
    sortOrder: row.sort_order,
    productCount: Number(row.product_count || 0),
    publishedCount: Number(row.published_count || 0),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export async function listCategories() {
  const rows = await categoryModel.findAll();
  return { data: rows.map(mapCategory) };
}
