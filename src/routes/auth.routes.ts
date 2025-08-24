import { Router } from 'express';
import AuthController from '../controllers/auth.controller';
import {
  validateUserLogin,
  validateUserRegistration,
  validateForgotPassword,
  validateUpdatePassword,
  validateAgentRegistration,
  validateCompanyLogin,
} from '../validations/auth.validation';
import { protect, protectCompany } from '../middleware/auth.middleware';

const router = Router();

// Registration and login routes
router.post('/register', validateUserRegistration, AuthController.registerUser);
router.post('/register-agent', validateAgentRegistration, AuthController.registerAgent);
router.post('/login', validateUserLogin, AuthController.loginUser);
router.post('/logout', AuthController.logoutUser);

// Company authentication routes
router.post('/company/login', validateCompanyLogin, AuthController.loginCompany);
router.post('/company/logout', AuthController.logoutCompany);

// Unified current entity route (handles both users and companies)
router.get('/me', protect, AuthController.getMe);

// Legacy routes for backward compatibility now using the unified me route
router.get('/company/me', protectCompany, AuthController.getCurrentCompany);

// router.get('/user/me', protect, AuthController.getCurrentUser);

// Password reset routes
router.post('/forgot-password', validateForgotPassword, AuthController.forgotPassword);
router.get('/reset-password/:token', AuthController.validateResetToken);
router.post('/reset-password/:token', validateUpdatePassword, AuthController.resetPassword);

// Email verification route
router.get('/verify-email/:token', AuthController.verifyEmail);

export default router;
