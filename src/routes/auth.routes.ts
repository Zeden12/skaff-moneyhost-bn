import { Router } from 'express';
import AuthController from '../controllers/auth.controller';
import { validateUserLogin, validateUserRegistration } from '../validations/auth.validation';

const router = Router();

router.post('/register', validateUserRegistration, AuthController.registerUser);
router.post('/login', validateUserLogin, AuthController.loginUser);
router.post('/logout', AuthController.logoutUser);

export default router;
