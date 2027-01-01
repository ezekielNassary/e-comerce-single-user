import { Router } from 'express';
import { status } from '../controllers/status.controller.js';
import { notFound } from '../middlewares/error.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import authRoutes from './auth.routes.js';
import storefrontRoutes from './storefront.routes.js';
import productRoutes from './product.routes.js';
import categoryRoutes from './category.routes.js';

const router = Router();

router.get('/status', status);

// Public routes: admin login + storefront (published products only).
router.use('/auth', authRoutes);
router.use('/storefront', storefrontRoutes);

// Admin routes: require a valid admin bearer token.
router.use('/products', requireAdmin, productRoutes);
router.use('/categories', requireAdmin, categoryRoutes);

// Any unmatched /api/v1/* path answers with the JSON 404 envelope.
router.use((req, res, next) => notFound(req, res, next));

export default router;
