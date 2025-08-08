import express from 'express';
import VIPRequestController from '../controllers/vip-request.controller';
import { protect, isAdmin, isUser } from '../middleware/auth.middleware';
import {
  validateCreateVIPRequest,
  validateApproveVIPRequest,
  validateRejectVIPRequest,
  validateVIPRequestQuery,
} from '../validations/vip-request.validation';

const router = express.Router();

// User routes - require user authentication
router.post('/', protect, isUser, validateCreateVIPRequest, VIPRequestController.createVIPRequest);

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
  VIPRequestController.approveVIPRequest
);

router.post(
  '/:requestId/reject',
  protect,
  isAdmin,
  validateRejectVIPRequest,
  VIPRequestController.rejectVIPRequest
);

router.get('/:requestId', protect, isAdmin, VIPRequestController.getVIPRequestById);

export default router;
