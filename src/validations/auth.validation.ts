import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

// User registration validation schema
export const userRegistrationSchema = z.object({
  firstName: z.string().min(2, { message: 'First name must be at least 2 characters' }),
  lastName: z.string().min(2, { message: 'Last name must be at least 2 characters' }),
  email: z.string().email({ message: 'Invalid email address' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters' }),
  photoUrl: z.string().url({ message: 'Invalid URL format' }).optional(),
});

export type UserRegistrationInput = z.infer<typeof userRegistrationSchema>;

// User login validation schema
export const userLoginSchema = z.object({
  email: z.string().email({ message: 'Invalid email address' }),
  password: z.string().min(1, { message: 'Password is required' }),
});

export type UserLoginInput = z.infer<typeof userLoginSchema>;

// Use the factory function to create validation middlewares
export const validateUserRegistration = validationMiddleware(userRegistrationSchema);
export const validateUserLogin = validationMiddleware(userLoginSchema);
