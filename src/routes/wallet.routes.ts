import { Router } from 'express';
import { WalletController } from '../controllers/wallet.controller';
import { protect, isAdmin } from '../middleware/auth.middleware';

const router = Router();

// Apply authentication middleware to all routes
router.use(protect);

// User wallet routes
router.get('/my-wallet', WalletController.getWalletInfo);
router.get('/my-transactions', WalletController.getWalletTransactions);

// Admin routes for wallet management
router.post('/admin/add-funds/user', isAdmin, WalletController.addFundsToUser);
router.post('/admin/add-funds/company', isAdmin, WalletController.addFundsToCompany);
router.post(
  '/admin/process-payout/:investmentId',
  isAdmin,
  WalletController.processInvestmentPayout
);
router.post('/admin/process-matured', isAdmin, WalletController.processMaturedInvestments);
router.post('/admin/lock-status', isAdmin, WalletController.setWalletLockStatus);
router.get('/admin/company/:companyId', isAdmin, WalletController.getCompanyWalletInfo);

// Company-specific payout management (New Admin Features)
router.get(
  '/admin/company/:companyId/matured',
  isAdmin,
  WalletController.getCompanyMaturedInvestments
);
router.post(
  '/admin/company/:companyId/process-payouts',
  isAdmin,
  WalletController.processCompanyPayouts
);

export default router;
