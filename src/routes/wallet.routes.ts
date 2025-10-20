import { Router } from 'express';
import { WalletController } from '../controllers/wallet.controller';
import { protect, isAdmin } from '../middleware/auth.middleware';
import { requireOTP } from '../middleware/otp.middleware';

const router = Router();

// Apply authentication middleware to all routes
router.use(protect);

// User wallet routes
router.get('/my-wallet', WalletController.getWalletInfo);
router.get('/my-wallet/overview', WalletController.getWalletOverview);
router.get('/my-transactions', WalletController.getWalletTransactions);
router.get('/dashboard-stats', WalletController.getUserDashboardStats);
router.get('/shares-stats', WalletController.getUserSharesStats);
router.get('/recent-activity', WalletController.getUserRecentActivity);
router.get('/active-investments', WalletController.getUserActiveInvestments);
router.get('/upcoming-payouts', WalletController.getUserUpcomingPayouts);

// Company wallet overview
 // Company wallet overview via authenticated company
 router.get('/my-wallet/overview', WalletController.getWalletOverview);
 router.get('/my-company/transactions', WalletController.getMyCompanyWalletTransactions);

// Admin routes for wallet management
router.post(
  '/admin/add-funds/user',
  protect,
  isAdmin,
  requireOTP('general'),
  WalletController.addFundsToUser
);
router.post(
  '/admin/add-funds/company',
  protect,
  isAdmin,
  requireOTP('general'),
  WalletController.addFundsToCompany
);

// NEW: Interest-only payout system endpoints
router.post(
  '/admin/process-interest-payout/:investmentId',
  protect,
  isAdmin,
  requireOTP('company-payouts'),
  WalletController.processInterestPayout
);
router.post(
  '/admin/process-capital-withdrawal/:investmentId',
  protect,
  isAdmin,
  requireOTP('company-payouts'),
  WalletController.processCapitalWithdrawal
);
router.post(
  '/admin/process-all-interest-payouts',
  protect,
  isAdmin,
  requireOTP('company-payouts'),
  WalletController.processAllMaturedInterestPayouts
);
router.get(
  '/admin/investments-ready-for-payout',
  protect,
  isAdmin,
  WalletController.getInvestmentsReadyForPayout
);

router.post('/admin/lock-status', protect, isAdmin, WalletController.setWalletLockStatus);
router.get('/admin/company/:companyId', protect, isAdmin, WalletController.getCompanyWalletInfo);
router.get('/admin/company/:companyId/transactions', protect, isAdmin, WalletController.getCompanyWalletTransactions);

export default router;
