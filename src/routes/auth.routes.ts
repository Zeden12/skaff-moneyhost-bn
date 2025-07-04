import { Router } from 'express';
import AuthController from '../controllers/auth.controller';
import {
  validateUserLogin,
  validateUserRegistration,
  validateForgotPassword,
  validateUpdatePassword,
  validateAgentRegistration,
} from '../validations/auth.validation';
import { protect } from '../middleware/auth.middleware';

const router = Router();

// Registration and login routes
router.post('/register', validateUserRegistration, AuthController.registerUser);
router.post('/register-agent', validateAgentRegistration, AuthController.registerAgent);
router.post('/login', validateUserLogin, AuthController.loginUser);
router.post('/logout', AuthController.logoutUser);

// Current user route
router.get('/me', protect, AuthController.getCurrentUser);

// Password reset routes
router.post('/forgot-password', validateForgotPassword, AuthController.forgotPassword);
router.get('/reset-password/:token', AuthController.validateResetToken);
router.post('/reset-password/:token', validateUpdatePassword, AuthController.resetPassword);

// Email verification route
router.get('/verify-email/:token', AuthController.verifyEmail);

export default router;
