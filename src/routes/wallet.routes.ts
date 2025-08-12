import { Router } from 'express';
import { WalletController } from '../controllers/wallet.controller';
import { protect, isAdmin } from '../middleware/auth.middleware';
import { requireOTP } from '../middleware/otp.middleware';

const router = Router();

// Apply authentication middleware to all routes
router.use(protect);

// User wallet routes
router.get('/my-wallet', WalletController.getWalletInfo);
router.get('/my-transactions', WalletController.getWalletTransactions);

// Admin routes for wallet management
router.post(
  '/admin/add-funds/user',
  isAdmin,
  requireOTP('general'),
  WalletController.addFundsToUser
);
router.post(
  '/admin/add-funds/company',
  isAdmin,
  requireOTP('general'),
  WalletController.addFundsToCompany
);
router.post(
  '/admin/process-payout/:investmentId',
  isAdmin,
  requireOTP('company-payouts'),
  WalletController.processInvestmentPayout
);
router.post(
  '/admin/process-matured',
  isAdmin,
  requireOTP('company-payouts'),
  WalletController.processMaturedInvestments
);
router.post('/admin/lock-status', isAdmin, WalletController.setWalletLockStatus);
router.get('/admin/company/:companyId', isAdmin, WalletController.getCompanyWalletInfo);

// Company-specific payout management
router.get(
  '/admin/company/:companyId/matured',
  isAdmin,
  WalletController.getCompanyMaturedInvestments
);
router.post(
  '/admin/company/:companyId/process-payouts',
  isAdmin,
  requireOTP('company-payouts'),
  WalletController.processCompanyPayouts
);

export default router;
