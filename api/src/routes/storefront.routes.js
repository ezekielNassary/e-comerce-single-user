import { Router } from 'express';
import * as storefrontController from '../controllers/storefront.controller.js';

const router = Router();

router.get('/products', storefrontController.listProducts);
router.get('/categories', storefrontController.listCategories);

export default router;
