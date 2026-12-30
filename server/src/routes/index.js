import assistantRoutes from './assistant.routes.js';
import reset from './reset.js';
import photos from './photos.js';
import { Router } from 'express';
import { env } from '../config/env.js';
import customerRoutes from './customer.routes.js';
import healthRoutes from './health.routes.js';
import publicRoutes from './public.routes.js';
import authRoutes from './auth.routes.js';
import adminRoutes from './admin.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/admin/auth', authRoutes);
router.use('/admin', adminRoutes);
if (!env.stagingAdmin) {
  router.use('/assistant', assistantRoutes);
  router.use('/reset',reset);
  router.use('/photos',photos);
  router.use('/customer', customerRoutes);
  router.use('/', publicRoutes);
}

export default router;
