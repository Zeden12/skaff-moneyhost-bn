import express from 'express';
import { AdminDashboardController } from '../controllers/admin-dashboard.controller';
import { protect, isAdmin } from '../middleware/auth.middleware';

const router = express.Router();

// Admin dashboard statistics
router.get('/dashboard-stats', protect, isAdmin, AdminDashboardController.getDashboardStats);

// Additional dashboard details
router.get('/dashboard-details', protect, isAdmin, AdminDashboardController.getDashboardDetails);

export default router;
