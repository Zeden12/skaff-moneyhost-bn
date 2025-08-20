import express from 'express';
import OTPController from '../controllers/otp.controller';
import { protect, isUser } from '../middleware/auth.middleware';
import {
  validateGenerateOTP,
  validateVerifyOTP,
  validateResendOTP,
} from '../validations/otp.validation';

const router = express.Router();

// Generate and send OTP
router.post('/generate', protect, validateGenerateOTP, OTPController.generateOTP);

// Verify OTP
router.post('/verify', protect, validateVerifyOTP, OTPController.verifyOTP);

// Resend OTP
router.post('/resend', protect, validateResendOTP, OTPController.resendOTP);

export default router;
