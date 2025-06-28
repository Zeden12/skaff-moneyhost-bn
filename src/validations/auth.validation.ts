import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';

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

export const validateUserRegistration = (req: Request, res: Response, next: NextFunction) => {
  try {
    userRegistrationSchema.parse(req.body);
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
      });
    }
    return res.status(500).json({
      success: false,
      error: 'Internal server error during validation',
    });
  }
};

export const validateUserLogin = (req: Request, res: Response, next: NextFunction) => {
  try {
    userLoginSchema.parse(req.body);
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
      });
    }
    return res.status(500).json({
      success: false,
      error: 'Internal server error during validation',
    });
  }
};
