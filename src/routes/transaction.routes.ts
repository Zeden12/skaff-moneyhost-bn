import express from 'express';
import TransactionController from '../controllers/transaction.controller';
import { protect, isUser } from '../middleware/auth.middleware';
import { requireOTPForAmount } from '../middleware/otp.middleware';
import {
  validateCreateTransaction,
  validateTransactionHistoryQuery,
} from '../validations/transaction.validation';
import vipRequestRoutes from './vip-request.routes';

const router = express.Router();

// VIP request routes
router.use('/vip-requests', vipRequestRoutes);

// Create a peer-to-peer transaction (transfer funds)
router.post(
  '/transfer',
  protect,
  isUser,
  validateCreateTransaction,
  requireOTPForAmount('transfer', 'amount', 100),
  TransactionController.createTransaction
);

// Get user's transaction history (users get their own, admins get all)
router.get(
  '/history',
  protect,
  validateTransactionHistoryQuery,
  TransactionController.getUserTransactions
);

// Get transaction statistics (user only)
router.get('/stats', protect, isUser, TransactionController.getUserTransactionStats);

// Get user's profile sharing link
router.get('/share-link', protect, isUser, TransactionController.getUserProfileLink);

// Get user profile by share ID (for sending money)
router.get('/profile/:shareId', protect, isUser, TransactionController.getUserByShareId);

// Get transaction by reference
router.get('/:reference', protect, isUser, TransactionController.getTransactionByReference);

export default router;
