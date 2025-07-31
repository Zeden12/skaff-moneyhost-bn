import { Router } from 'express';
import { GlobalInvestmentPeriodController } from '../controllers/global-investment-period.controller';
import { protect, isAdmin } from '../middleware/auth.middleware';
import {
  validateCreateGlobalPeriod,
  validateUpdateGlobalPeriod,
  validateGlobalPeriodQuery,
} from '../validations/global-investment-period.validation';

const router = Router();

// Apply authentication middleware to all routes
router.use(protect);

// GET /api/global-periods - Get all global periods with optional filtering
router.get('/', validateGlobalPeriodQuery, GlobalInvestmentPeriodController.getGlobalPeriods);

// GET /api/global-periods/active - Get currently active period
router.get('/active', GlobalInvestmentPeriodController.getActivePeriod);

// GET /api/global-periods/stats - Get global investment statistics
router.get('/stats', GlobalInvestmentPeriodController.getGlobalPeriodStats);

// POST /api/global-periods - Create new global period (admin only)
router.post(
  '/',
  isAdmin,
  validateCreateGlobalPeriod,
  GlobalInvestmentPeriodController.createGlobalPeriod
);

// POST /api/global-periods/:periodId/activate - Activate global period (admin only)
router.post('/:periodId/activate', isAdmin, GlobalInvestmentPeriodController.activateGlobalPeriod);

// PUT /api/global-periods/:periodId - Update global period (admin only)
router.put(
  '/:periodId',
  isAdmin,
  validateUpdateGlobalPeriod,
  GlobalInvestmentPeriodController.updateGlobalPeriod
);

// DELETE /api/global-periods/:periodId - Delete global period (admin only)
router.delete('/:periodId', isAdmin, GlobalInvestmentPeriodController.deleteGlobalPeriod);

// POST /api/global-periods/update-statuses - Update statuses based on dates (admin only)
router.post(
  '/update-statuses',
  isAdmin,
  GlobalInvestmentPeriodController.updateGlobalPeriodStatuses
);

export default router;
