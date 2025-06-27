import { Router } from 'express';
import AuthController from '../controllers/auth.controller';
import { validateUserRegistration } from '../validations/auth.validation';

const router = Router();

router.post('/register', validateUserRegistration, AuthController.registerUser);

export default router;
