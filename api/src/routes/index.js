import { Router } from 'express';
import { status } from '../controllers/status.controller.js';
import { notFound } from '../middlewares/error.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import authRoutes from './auth.routes.js';
import storefrontRoutes from './storefront.routes.js';
import productRoutes from './product.routes.js';
import categoryRoutes from './category.routes.js';
import orderRoutes from './order.routes.js';
import customerRoutes from './customer.routes.js';
import accountRoutes from './account.routes.js';
import { requireCustomer } from '../middlewares/requireCustomer.js';

const router = Router();

router.get('/status', status);

// Public routes: admin login + storefront (published products only).
router.use('/auth', authRoutes);
router.use('/storefront', storefrontRoutes);

// Customer account routes: require a customer bearer token.
router.use('/account', requireCustomer, accountRoutes);

// Admin routes: require a valid admin bearer token.
router.use('/products', requireAdmin, productRoutes);
router.use('/categories', requireAdmin, categoryRoutes);
router.use('/orders', requireAdmin, orderRoutes);
router.use('/customers', requireAdmin, customerRoutes);

// Any unmatched /api/v1/* path answers with the JSON 404 envelope.
router.use((req, res, next) => notFound(req, res, next));

export default router;
