import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

// User registration validation schema
export const userRegistrationSchema = z.object({
  firstName: z.string().min(2, { message: 'First name must be at least 2 characters' }),
  lastName: z.string().min(2, { message: 'Last name must be at least 2 characters' }),
  email: z.string().email({ message: 'Invalid email address' }),
  phone: z.string().min(10, { message: 'Phone number must be at least 10 characters' }),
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

// Forgot password validation schema
export const forgotPasswordSchema = z.object({
  email: z.string().email({ message: 'Invalid email address' }),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

// Password update validation schema
export const updatePasswordSchema = z
  .object({
    password: z.string().min(6, { message: 'Password must be at least 6 characters' }),
    confirmPassword: z
      .string()
      .min(6, { message: 'Confirm password must be at least 6 characters' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;

// Agent registration validation schema
export const agentRegistrationSchema = z.object({
  agentId: z.string().min(1, { message: 'Agent ID is required' }),
  token: z.string().min(1, { message: 'Token is required' }),
  firstName: z.string().min(2, { message: 'First name must be at least 2 characters' }),
  lastName: z.string().min(2, { message: 'Last name must be at least 2 characters' }),
  phone: z.string().min(10, { message: 'Phone number must be at least 10 characters' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters' }),
});

export type AgentRegistrationInput = z.infer<typeof agentRegistrationSchema>;

// Company login validation schema
export const companyLoginSchema = z.object({
  email: z.string().email({ message: 'Invalid email address' }),
  password: z.string().min(1, { message: 'Password is required' }),
});

export type CompanyLoginInput = z.infer<typeof companyLoginSchema>;

// Use the factory function to create validation middlewares
export const validateUserRegistration = validationMiddleware(userRegistrationSchema);
export const validateUserLogin = validationMiddleware(userLoginSchema);
export const validateForgotPassword = validationMiddleware(forgotPasswordSchema);
export const validateUpdatePassword = validationMiddleware(updatePasswordSchema);
export const validateAgentRegistration = validationMiddleware(agentRegistrationSchema);
export const validateCompanyLogin = validationMiddleware(companyLoginSchema);
