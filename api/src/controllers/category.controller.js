import { asyncHandler } from '../utils/asyncHandler.js';
import * as categoryService from '../services/category.service.js';

/** GET /api/v1/categories — categories with product counts. */
export const list = asyncHandler(async (req, res) => {
  const result = await categoryService.listCategories();
  res.json(result);
});
