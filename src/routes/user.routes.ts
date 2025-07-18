import express from 'express';
import UserController from '../controllers/user.controller';
import { protect, isAdmin } from '../middleware/auth.middleware';

const router = express.Router();

router.delete('/:id', protect, isAdmin, UserController.deleteUserByAdmin);
router.get('/users', protect, isAdmin, UserController.getAllUsers);
router.get('/agents', protect, isAdmin, UserController.getAllAgents);
router.patch('/ban/:id', protect, isAdmin, UserController.banUser);
router.patch('/unban/:id', protect, isAdmin, UserController.unbanUser);
router.get('/banned', protect, isAdmin, UserController.getAllBannedUsers);

// Admin verification routes
router.patch('/verify/:id', protect, isAdmin, UserController.verifyUser);
router.get('/pending', protect, isAdmin, UserController.getAllPendingUsers);
router.get('/verified', protect, isAdmin, UserController.getAllVerifiedUsers);

export default router;
