import express from 'express';
import WithdrawalController from '../controllers/withdrawal.controller';
import { protect, isAdmin, isAgent } from '../middleware/auth.middleware';
import { requireOTP } from '../middleware/otp.middleware';
import {
  validateWithdrawal,
  validateAgentTransactionsQuery,
} from '../validations/transfer.validation';

const router = express.Router();

// User or Company creates a withdrawal request
router.post(
  '/',
  protect,
  validateWithdrawal,
  requireOTP('withdrawal'),
  WithdrawalController.createWithdrawal
);

// Admin approves the withdrawal (first step)
router.post(
  '/:id/approve-admin',
  protect,
  isAdmin,
  requireOTP('withdrawal'),
  WithdrawalController.approveWithdrawalByAdmin
);

// Agent approves the withdrawal (second step - completes the withdrawal)
router.post(
  '/:id/approve-agent',
  protect,
  isAgent,
  requireOTP('withdrawal'),
  WithdrawalController.approveWithdrawalByAgent
);

// Admin rejects withdrawal (with OTP requirement)
router.post(
  '/:id/reject-admin',
  protect,
  isAdmin,
  requireOTP('withdrawal'),
  WithdrawalController.rejectWithdrawal
);

// Reject withdrawal (can be done by either agent or user - no OTP required)
router.post('/:id/reject', protect, WithdrawalController.rejectWithdrawal);

// Get user's withdrawals
router.get('/user', protect, WithdrawalController.getUserWithdrawals);

// Get pending withdrawals for logged-in user
router.get('/pending', protect, WithdrawalController.getUserPendingWithdrawals);

// Get agent's withdrawals
router.get('/agent', protect, isAgent, WithdrawalController.getAgentWithdrawals);
// Get pending withdrawals for logged-in agent
router.get(
  '/agent/pending',
  protect,
  isAgent,
  WithdrawalController.getAgentPendingWithdrawals
);

// Get all agents for frontend dropdowns
router.get('/agents', protect, WithdrawalController.getAllAgents);
// Admin endpoint to list all withdrawals pending admin approval
router.get(
  '/admin/pending',
  protect,
  isAdmin,
  WithdrawalController.getAdminPendingWithdrawals
);

// Admin endpoint to get agent's deposits and withdrawals within a timeframe
router.get(
  '/admin/agent/:agentUserId/transactions',
  protect,
  isAdmin,
  validateAgentTransactionsQuery,
  WithdrawalController.getAgentTransactions
);

export default router;
