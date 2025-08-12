import express from 'express';
import VIPRequestController from '../controllers/vip-request.controller';
import { protect, isAdmin, isUser } from '../middleware/auth.middleware';
import { requireOTP } from '../middleware/otp.middleware';
import {
  validateCreateVIPRequest,
  validateApproveVIPRequest,
  validateRejectVIPRequest,
  validateVIPRequestQuery,
} from '../validations/vip-request.validation';

const router = express.Router();

// User routes - require user authentication
router.post(
  '/',
  protect,
  isUser,
  validateCreateVIPRequest,
  requireOTP('vip-transfer'),
  VIPRequestController.createVIPRequest
);

router.get('/my-requests', protect, isUser, VIPRequestController.getUserVIPRequests);

// Admin routes - require admin authentication
router.get(
  '/pending',
  protect,
  isAdmin,
  validateVIPRequestQuery,
  VIPRequestController.getPendingVIPRequests
);

router.post(
  '/:requestId/approve',
  protect,
  isAdmin,
  validateApproveVIPRequest,
  requireOTP('vip-transfer'),
  VIPRequestController.approveVIPRequest
);

router.post(
  '/:requestId/reject',
  protect,
  isAdmin,
  validateRejectVIPRequest,
  requireOTP('vip-transfer'),
  VIPRequestController.rejectVIPRequest
);

router.get('/:requestId', protect, isAdmin, VIPRequestController.getVIPRequestById);

export default router;
