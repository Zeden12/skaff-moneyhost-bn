import { Router } from 'express';
import { AdminInvestmentController } from '../controllers/admin-investment.controller';
import { isAdmin, protect } from '../middleware/auth.middleware';
import { requireOTP } from '../middleware/otp.middleware';

const router = Router();

// Capital withdrawal management
router.get('/capital-withdrawals/pending', protect, isAdmin, AdminInvestmentController.getPendingCapitalWithdrawals);
router.get('/capital-withdrawals/approved', protect, isAdmin, AdminInvestmentController.getApprovedCapitalWithdrawals);

router.post(
  '/capital-withdrawals/:investmentId/approve',
  protect,
  isAdmin,
  requireOTP('general'),
  AdminInvestmentController.approveCapitalWithdrawal
);

router.post(
  '/capital-withdrawals/:investmentId/reject',
  protect,
  isAdmin,
  requireOTP('general'),
  AdminInvestmentController.rejectCapitalWithdrawal
);

// Interest payout management
router.get(
  '/companies/:companyId/investments-ready-for-payout',
  protect,
  isAdmin,
  AdminInvestmentController.getCompanyInvestmentsReadyForPayout
);

// Dashboard and analytics
router.get('/dashboard-stats', protect, isAdmin, AdminInvestmentController.getInvestmentDashboardStats);
router.get('/analytics', protect, isAdmin, AdminInvestmentController.getInvestmentAnalytics);

export default router;
