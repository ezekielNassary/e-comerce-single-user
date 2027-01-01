import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import * as customerController from '../controllers/customer.controller.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { requireCustomer } from '../middlewares/requireCustomer.js';

const router = Router();

/* Admin auth */
router.post('/admin/login', authController.login);
router.get('/admin/me', requireAdmin, authController.me);
router.post('/admin/logout', requireAdmin, authController.logout);

/* Customer (storefront account) auth */
router.post('/customer/register', customerController.register);
router.post('/customer/login', customerController.login);
router.get('/customer/me', requireCustomer, customerController.me);
router.post('/customer/logout', requireCustomer, customerController.logout);

router.use((req, res, next) => authController.methodNotAllowed(req, res, next));

export default router;
