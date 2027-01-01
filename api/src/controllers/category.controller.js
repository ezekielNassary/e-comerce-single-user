import { asyncHandler } from '../utils/asyncHandler.js';
import * as categoryService from '../services/category.service.js';

/** GET /api/v1/categories — categories with product counts. */
export const list = asyncHandler(async (req, res) => {
  res.json(await categoryService.listCategories());
});

/** POST /api/v1/categories — create a category or subcategory. */
export const create = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.body || {});
  res.status(201).json({ data: category });
});

/** PUT|PATCH /api/v1/categories/:id — update name/slug/parent/active/sort order. */
export const update = asyncHandler(async (req, res) => {
  const category = await categoryService.updateCategory(req.params.id, req.body || {});
  res.json({ data: category });
});

/** DELETE /api/v1/categories/:id — blocked while products or subcategories exist. */
export const remove = asyncHandler(async (req, res) => {
  res.json(await categoryService.deleteCategory(req.params.id));
});
