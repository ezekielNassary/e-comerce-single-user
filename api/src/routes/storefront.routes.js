import { Router } from 'express';
import * as storefrontController from '../controllers/storefront.controller.js';
import * as orderController from '../controllers/order.controller.js';
import { requireCustomer } from '../middlewares/requireCustomer.js';

const router = Router();

router.get('/products', storefrontController.listProducts);
router.get('/categories', storefrontController.listCategories);

// Checkout — a signed-in customer places an order from their cart.
router.post('/orders', requireCustomer, orderController.create);

export default router;
