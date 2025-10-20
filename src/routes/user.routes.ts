import express from 'express';
import UserController from '../controllers/user.controller';
import UserSearchController from '../controllers/user-search.controller';
import { protect, isAdmin, isUser } from '../middleware/auth.middleware';
import { requireOTP } from '../middleware/otp.middleware';

const router = express.Router();

// User wallet endpoint
router.get('/wallet', protect, isUser, UserSearchController.getWalletBalance);

// Admin routes
router.delete('/:id', protect, isAdmin, requireOTP('delete-user'), UserController.deleteUserByAdmin);
router.get('/users', protect, isAdmin, UserController.getAllUsers);
router.get('/agents', protect, isAdmin, UserController.getAllAgents);
router.get('/agents/stats', protect, isAdmin, UserController.getAgentStats);
router.get('/investors', protect, isAdmin, UserController.getAllInvestors);
router.patch('/ban/:id', protect, isAdmin, requireOTP('general'), UserController.banUser);
router.patch('/unban/:id', protect, isAdmin, requireOTP('general'), UserController.unbanUser);
router.get('/banned', protect, isAdmin, UserController.getAllBannedUsers);

// Admin verification routes
router.patch('/verify/:id', protect, isAdmin, requireOTP('general'), UserController.verifyUser);
router.patch('/reject/:id', protect, isAdmin, UserController.rejectUser);
router.get('/pending', protect, isAdmin, UserController.getAllPendingUsers);
router.get('/verified', protect, isAdmin, UserController.getAllVerifiedUsers);

// Admin statistics
router.get('/stats', protect, isAdmin, UserController.getUserStats);

// Admin user data routes
router.get('/:userId/wallet', protect, isAdmin, UserController.getUserWallet);
router.get('/:userId/investments', protect, isAdmin, UserController.getUserInvestments);
router.get(
  '/:userId/investment-summary',
  protect,
  isAdmin,
  UserController.getUserInvestmentSummary
);

export default router;
