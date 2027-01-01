import fs from 'node:fs';
import path from 'node:path';
import * as productModel from '../models/product.model.js';
import * as categoryModel from '../models/category.model.js';
import { config } from '../config/index.js';
import { ApiError } from '../utils/ApiError.js';
import { slugify } from './category.service.js';
import { buildMeta, parsePagination, parseSort } from '../utils/pagination.js';

const SORTABLE = Object.keys(productModel.SORT_COLUMNS);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TRUE_VALUES = new Set(['1', 'true', 'on', 'yes']);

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

export function mapImage(row) {
  return {
    id: row.id,
    path: row.image_path,
    altText: row.alt_text,
    sortOrder: row.sort_order,
    isPrimary: Boolean(row.is_primary),
    createdAt: toIso(row.created_at),
  };
}

export async function listProducts(queryParams = {}) {
  const { page, limit, offset } = parsePagination(queryParams, { defaultLimit: 10, maxLimit: 100 });
  const { sort, order } = parseSort(queryParams, SORTABLE, 'created_at');

  const categoryId = Number.parseInt(queryParams.category_id, 10) || null;
  // Filtering by a department also matches its subcategories (same rule as the storefront).
  let categoryIds;
  if (categoryId) {
    const children = await categoryModel.findChildren(categoryId);
    categoryIds = [categoryId, ...children.map((child) => child.id)];
  }

  const filters = {
    search: typeof queryParams.search === 'string' ? queryParams.search.trim().slice(0, 120) : '',
    status: ['draft', 'published'].includes(queryParams.status) ? queryParams.status : '',
    categoryIds,
    stockStatus: ['in_stock', 'out_of_stock', 'low_stock'].includes(queryParams.stock_status) ? queryParams.stock_status : '',
  };

  const [rows, total] = await Promise.all([
    productModel.findPage({ ...filters, limit, offset, sort, order }),
    productModel.count(filters),
  ]);

  return { data: rows.map(mapProduct), meta: buildMeta({ page, limit, total }) };
}

/* ------------------------------- validation ------------------------------- */

function parseId(raw, field = 'id') {
  const id = Number.parseInt(raw, 10);
  if (!Number.isFinite(id) || id <= 0) throw ApiError.validation(`Invalid ${field}.`, { field });
  return id;
}

function cleanName(raw) {
  const name = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 200) {
    throw ApiError.validation('Product name is required (2–200 characters).', { field: 'name' });
  }
  return name;
}

function cleanSlug(raw) {
  const slug = String(raw ?? '').trim().toLowerCase();
  if (!slug || slug.length > 220 || !SLUG_RE.test(slug)) {
    throw ApiError.validation('Slug may only contain lowercase letters, numbers and single hyphens.', { field: 'slug' });
  }
  return slug;
}

function cleanSku(raw) {
  if (raw === undefined) return undefined;
  if (raw === null || String(raw).trim() === '') return null;
  const sku = String(raw).trim();
  if (sku.length > 80) throw ApiError.validation('SKU must be at most 80 characters.', { field: 'sku' });
  return sku;
}

function toMoney(raw, field, label) {
  const value = typeof raw === 'string' ? Number(raw.replace(/,/g, '').trim()) : Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 999999999.99) {
    throw ApiError.validation(`${label} must be a number between 0 and 999,999,999.99.`, { field });
  }
  return Math.round(value * 100) / 100;
}

function parseStock(raw) {
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value < 0 || value > 1000000) {
    throw ApiError.validation('Stock must be a whole number between 0 and 1,000,000.', { field: 'stock' });
  }
  return value;
}

function parseStatus(raw) {
  const status = String(raw ?? '').toLowerCase();
  if (!['draft', 'published'].includes(status)) {
    throw ApiError.validation('Status must be "draft" or "published".', { field: 'status' });
  }
  return status;
}

function parseBool(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw === 'boolean') return raw;
  return TRUE_VALUES.has(String(raw).toLowerCase());
}

function optionalText(raw, field, max) {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  const text = String(raw).trim();
  if (text.length > max) throw ApiError.validation(`${field} must be at most ${max} characters.`, { field });
  return text || null;
}

async function resolveCategory(raw) {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '' || raw === 0 || raw === '0') return null;
  const categoryId = parseId(raw, 'category_id');
  const category = await categoryModel.findById(categoryId);
  if (!category) throw ApiError.validation('The selected category does not exist.', { field: 'category_id' });
  return categoryId;
}

async function uniqueSlug(name, ignoreId = null) {
  const base = slugify(name) || 'product';
  let candidate = base;
  let suffix = 2;
  while (await productModel.slugTaken(candidate, ignoreId)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

async function assertSlugAvailable(slug, ignoreId = null) {
  if (await productModel.slugTaken(slug, ignoreId)) {
    throw new ApiError(409, 'SLUG_TAKEN', `Another product already uses the slug "${slug}".`, { field: 'slug' });
  }
}

async function assertSkuAvailable(sku, ignoreId = null) {
  if (sku && (await productModel.skuTaken(sku, ignoreId))) {
    throw new ApiError(409, 'SKU_TAKEN', `Another product already uses the SKU "${sku}".`, { field: 'sku' });
  }
}

/* ----------------------------- single product ----------------------------- */

export async function getProduct(rawId) {
  const id = parseId(rawId);
  const row = await productModel.findById(id);
  if (!row) throw ApiError.notFound(`Product #${id} was not found`);
  const images = await productModel.findImages(id);
  return { data: { ...mapProduct(row), description: row.description, images: images.map(mapImage) } };
}

export async function createProduct(payload = {}) {
  const name = cleanName(payload.name);
  const explicitSlug = payload.slug !== undefined && String(payload.slug).trim() !== '';
  const slug = explicitSlug ? cleanSlug(payload.slug) : await uniqueSlug(name);
  if (explicitSlug) await assertSlugAvailable(slug);

  const sku = cleanSku(payload.sku);
  if (sku) await assertSkuAvailable(sku);

  if (payload.price === undefined || payload.price === null || payload.price === '') {
    throw ApiError.validation('Price is required.', { field: 'price' });
  }

  const product = {
    name,
    slug,
    sku: sku ?? null,
    categoryId: (await resolveCategory(payload.category_id)) ?? null,
    price: toMoney(payload.price, 'price', 'Price'),
    comparePrice: payload.compare_price === undefined || payload.compare_price === null || payload.compare_price === ''
      ? null
      : toMoney(payload.compare_price, 'compare_price', 'Compare-at price'),
    stock: payload.stock === undefined || payload.stock === '' ? 0 : parseStock(payload.stock),
    status: payload.status === undefined || payload.status === '' ? 'draft' : parseStatus(payload.status),
    isFeatured: parseBool(payload.is_featured, false),
    shortDescription: optionalText(payload.short_description, 'Short description', 500) ?? null,
    description: optionalText(payload.description, 'Description', 10000) ?? null,
  };

  const id = await productModel.create(product);
  return getProduct(id);
}

export async function updateProduct(rawId, payload = {}) {
  const id = parseId(rawId);
  const existing = await productModel.findById(id);
  if (!existing) throw ApiError.notFound(`Product #${id} was not found`);

  const fields = {};

  if (payload.name !== undefined) fields.name = cleanName(payload.name);

  if (payload.slug !== undefined && String(payload.slug).trim() !== '') {
    const slug = cleanSlug(payload.slug);
    if (slug !== existing.slug) {
      await assertSlugAvailable(slug, id);
      fields.slug = slug;
    }
  }

  const sku = cleanSku(payload.sku);
  if (sku !== undefined) {
    if (sku !== null && sku !== existing.sku) await assertSkuAvailable(sku, id);
    fields.sku = sku;
  }

  const categoryId = await resolveCategory(payload.category_id);
  if (categoryId !== undefined) fields.category_id = categoryId;

  if (payload.price !== undefined) {
    if (payload.price === null || payload.price === '') throw ApiError.validation('Price is required.', { field: 'price' });
    fields.price = toMoney(payload.price, 'price', 'Price');
  }

  if (payload.compare_price !== undefined) {
    fields.compare_price = payload.compare_price === null || payload.compare_price === ''
      ? null
      : toMoney(payload.compare_price, 'compare_price', 'Compare-at price');
  }

  if (payload.stock !== undefined) fields.stock = payload.stock === '' ? 0 : parseStock(payload.stock);
  if (payload.status !== undefined) fields.status = parseStatus(payload.status);
  if (payload.is_featured !== undefined) fields.is_featured = parseBool(payload.is_featured, Boolean(existing.is_featured));

  const shortDescription = optionalText(payload.short_description, 'Short description', 500);
  if (shortDescription !== undefined) fields.short_description = shortDescription;
  const description = optionalText(payload.description, 'Description', 10000);
  if (description !== undefined) fields.description = description;

  if (Object.keys(fields).length > 0) await productModel.update(id, fields);
  return getProduct(id);
}

function removeUploadedFile(imagePath) {
  if (!imagePath || !imagePath.startsWith('/uploads/')) return;
  const root = path.resolve(config.uploadDir);
  const absolute = path.resolve(root, imagePath.replace(/^\/uploads\//, ''));
  if (!absolute.startsWith(`${root}${path.sep}`)) return;
  fs.promises.unlink(absolute).catch(() => undefined);
}

export async function deleteProduct(rawId) {
  const id = parseId(rawId);
  const existing = await productModel.findById(id);
  if (!existing) throw ApiError.notFound(`Product #${id} was not found`);
  const images = await productModel.findImages(id);

  await productModel.remove(id); // product_images rows cascade
  images.forEach((image) => removeUploadedFile(image.image_path));
  return { ok: true, id };
}

/* ------------------------------ product images ----------------------------- */

async function requireProduct(rawId) {
  const id = parseId(rawId);
  const product = await productModel.findById(id);
  if (!product) throw ApiError.notFound(`Product #${id} was not found`);
  return product;
}

export async function addProductImages(rawId, files = []) {
  const product = await requireProduct(rawId);
  if (!Array.isArray(files) || files.length === 0) {
    throw ApiError.validation('Attach at least one image in the "images" field.', { field: 'images' });
  }
  for (const file of files) {
    const imagePath = `/uploads/products/${file.filename}`;
    await productModel.addImage(product.id, imagePath, product.name.slice(0, 200));
  }
  const images = await productModel.findImages(product.id);
  return { data: images.map(mapImage) };
}

export async function deleteProductImage(rawProductId, rawImageId) {
  const product = await requireProduct(rawProductId);
  const imageId = parseId(rawImageId, 'imageId');
  const image = await productModel.findImageById(imageId);
  if (!image || image.product_id !== product.id) {
    throw ApiError.notFound(`Image #${imageId} was not found on product #${product.id}`);
  }

  await productModel.deleteImage(imageId);
  removeUploadedFile(image.image_path);
  if (image.is_primary) await productModel.promoteFirstImage(product.id);

  const images = await productModel.findImages(product.id);
  return { data: images.map(mapImage) };
}

export async function setPrimaryProductImage(rawProductId, rawImageId) {
  const product = await requireProduct(rawProductId);
  const imageId = parseId(rawImageId, 'imageId');
  const image = await productModel.findImageById(imageId);
  if (!image || image.product_id !== product.id) {
    throw ApiError.notFound(`Image #${imageId} was not found on product #${product.id}`);
  }

  await productModel.clearPrimary(product.id);
  await productModel.setPrimary(imageId);

  const images = await productModel.findImages(product.id);
  return { data: images.map(mapImage) };
}
