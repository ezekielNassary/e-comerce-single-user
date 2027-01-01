import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';

const router = Router();

router.post('/admin/login', authController.login);
router.get('/admin/me', requireAdmin, authController.me);
router.post('/admin/logout', requireAdmin, authController.logout);

router.use((req, res, next) => authController.methodNotAllowed(req, res, next));

export default router;
