import * as categoryModel from '../models/category.model.js';
import { ApiError } from '../utils/ApiError.js';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TRUE_VALUES = new Set(['1', 'true', 'on', 'yes']);

const toIso = (value) => (value instanceof Date ? value.toISOString() : value ?? null);

export function mapCategory(row) {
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

export function slugify(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 90);
}

function parseId(raw, field = 'id') {
  const id = Number.parseInt(raw, 10);
  if (!Number.isFinite(id) || id <= 0) {
    throw ApiError.validation(`Invalid ${field}.`, { field });
  }
  return id;
}

function cleanName(raw) {
  const name = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 120) {
    throw ApiError.validation('Category name is required (2–120 characters).', { field: 'name' });
  }
  return name;
}

function cleanSlug(raw) {
  const slug = String(raw ?? '').trim().toLowerCase();
  if (!slug || slug.length > 90 || !SLUG_RE.test(slug)) {
    throw ApiError.validation('Slug may only contain lowercase letters, numbers and single hyphens.', { field: 'slug' });
  }
  return slug;
}

function cleanOptionalText(raw, field, max) {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  const text = String(raw).trim();
  if (text.length > max) throw ApiError.validation(`${field} must be at most ${max} characters.`, { field });
  return text || null;
}

function parseBool(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw === 'boolean') return raw;
  return TRUE_VALUES.has(String(raw).toLowerCase());
}

function parseSortOrder(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value)) throw ApiError.validation('Sort order must be a number.', { field: 'sort_order' });
  return Math.max(0, Math.min(9999, value));
}

async function assertSlugAvailable(slug, ignoreId = null) {
  if (await categoryModel.slugTaken(slug, ignoreId)) {
    throw new ApiError(409, 'SLUG_TAKEN', `Another category already uses the slug "${slug}".`, { field: 'slug' });
  }
}

async function generateUniqueSlug(name, ignoreId = null) {
  const base = slugify(name) || 'category';
  let candidate = base;
  let suffix = 2;
  while (await categoryModel.slugTaken(candidate, ignoreId)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/** Resolve + validate parent_id. Returns undefined when the payload omits it. */
async function resolveParent(rawParent, selfId = null) {
  if (rawParent === undefined) return undefined;
  if (rawParent === null || rawParent === '' || rawParent === 0 || rawParent === '0') return null;

  const parentId = parseId(rawParent, 'parent_id');
  if (selfId && parentId === selfId) {
    throw ApiError.validation('A category cannot be its own parent.', { field: 'parent_id' });
  }
  const parent = await categoryModel.findById(parentId);
  if (!parent) throw ApiError.validation('Parent category does not exist.', { field: 'parent_id' });
  if (parent.parent_id) {
    throw ApiError.validation('Categories support two levels only — pick a top-level category as the parent.', { field: 'parent_id' });
  }
  if (selfId) {
    const children = await categoryModel.findChildren(selfId);
    if (children.some((child) => child.id === parentId)) {
      throw ApiError.validation('A category cannot be moved under one of its own subcategories.', { field: 'parent_id' });
    }
  }
  return parentId;
}

export async function listCategories() {
  const rows = await categoryModel.findAll();
  return { data: rows.map(mapCategory) };
}

export async function createCategory(payload = {}) {
  const name = cleanName(payload.name);
  const explicitSlug = payload.slug !== undefined && String(payload.slug).trim() !== '';
  const slug = explicitSlug ? cleanSlug(payload.slug) : await generateUniqueSlug(name);
  if (explicitSlug) await assertSlugAvailable(slug);

  const category = {
    name,
    slug,
    description: cleanOptionalText(payload.description, 'Description', 500) ?? null,
    image: cleanOptionalText(payload.image, 'Image', 500) ?? null,
    parentId: (await resolveParent(payload.parent_id ?? payload.parentId)) ?? null,
    isActive: parseBool(payload.is_active ?? payload.isActive, true),
    sortOrder: parseSortOrder(payload.sort_order ?? payload.sortOrder, 0),
  };

  const id = await categoryModel.create(category);
  return mapCategory(await categoryModel.findById(id));
}

export async function updateCategory(rawId, payload = {}) {
  const id = parseId(rawId);
  const existing = await categoryModel.findById(id);
  if (!existing) throw ApiError.notFound(`Category #${id} was not found`);

  const fields = {};

  if (payload.name !== undefined) fields.name = cleanName(payload.name);

  if (payload.slug !== undefined && String(payload.slug).trim() !== '') {
    const slug = cleanSlug(payload.slug);
    if (slug !== existing.slug) {
      await assertSlugAvailable(slug, id);
      fields.slug = slug;
    }
  }

  const description = cleanOptionalText(payload.description, 'Description', 500);
  if (description !== undefined) fields.description = description;
  const image = cleanOptionalText(payload.image, 'Image', 500);
  if (image !== undefined) fields.image = image;

  const parentId = await resolveParent(payload.parent_id ?? payload.parentId, id);
  if (parentId !== undefined) {
    if (parentId !== null) {
      const children = await categoryModel.findChildren(id);
      if (children.length > 0) {
        throw ApiError.validation(
          'This category has subcategories — move or delete them before placing it under another department.',
          { field: 'parent_id' },
        );
      }
    }
    fields.parent_id = parentId;
  }

  const isActive = parseBool(payload.is_active ?? payload.isActive, undefined);
  if (isActive !== undefined) fields.is_active = isActive;

  const sortOrder = parseSortOrder(payload.sort_order ?? payload.sortOrder, undefined);
  if (sortOrder !== undefined) fields.sort_order = sortOrder;

  if (Object.keys(fields).length === 0) return mapCategory(existing);

  await categoryModel.update(id, fields);
  return mapCategory(await categoryModel.findById(id));
}

export async function deleteCategory(rawId) {
  const id = parseId(rawId);
  const existing = await categoryModel.findById(id);
  if (!existing) throw ApiError.notFound(`Category #${id} was not found`);

  const products = await categoryModel.countProducts(id);
  if (products > 0) {
    throw new ApiError(
      409,
      'CATEGORY_IN_USE',
      `“${existing.name}” still has ${products} ${products === 1 ? 'product' : 'products'}. Move or delete them first.`,
    );
  }
  const children = await categoryModel.findChildren(id);
  if (children.length > 0) {
    throw new ApiError(
      409,
      'CATEGORY_HAS_CHILDREN',
      `“${existing.name}” has ${children.length} ${children.length === 1 ? 'subcategory' : 'subcategories'}. Delete them first.`,
    );
  }

  await categoryModel.remove(id);
  return { ok: true, id };
}
