import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';

// Schema for generating OTP
const generateOTPSchema = z.object({
  body: z.object({
    purpose: z.enum(['withdrawal', 'transfer', 'investment', 'general', 'company-payouts', 'company-savings', 'vip-transfer', 'delete-user', 'delete-company', 'delete-agent'], {
      required_error: 'Purpose is required',
      invalid_type_error: 'Invalid purpose type',
    }),
    metadata: z
      .object({
        amount: z.number().positive().optional(),
        recipientId: z.string().optional(),
        companyId: z.string().optional(),
        withdrawalId: z.string().optional(),
        transactionId: z.string().optional(),
      })
      .optional(),
  }),
});

// Schema for verifying OTP
const verifyOTPSchema = z.object({
  body: z.object({
    otp: z
      .string({
        required_error: 'OTP is required',
      })
      .length(6, 'OTP must be 6 digits')
      .regex(/^\d{6}$/, 'OTP must contain only numbers'),
    purpose: z.enum(['withdrawal', 'transfer', 'investment', 'general', 'company-payouts', 'company-savings', 'vip-transfer', 'delete-user', 'delete-company', 'delete-agent'], {
      required_error: 'Purpose is required',
      invalid_type_error: 'Invalid purpose type',
    }),
  }),
});

// Schema for resending OTP
const resendOTPSchema = z.object({
  body: z.object({
    purpose: z.enum(['withdrawal', 'transfer', 'investment', 'general', 'company-payouts', 'company-savings', 'vip-transfer', 'delete-user', 'delete-company', 'delete-agent'], {
      required_error: 'Purpose is required',
      invalid_type_error: 'Invalid purpose type',
    }),
    metadata: z
      .object({
        amount: z.number().positive().optional(),
        recipientId: z.string().optional(),
        companyId: z.string().optional(),
        withdrawalId: z.string().optional(),
        transactionId: z.string().optional(),
      })
      .optional(),
  }),
});

// Middleware to validate generate OTP request
export const validateGenerateOTP = (req: Request, res: Response, next: NextFunction) => {
  try {
    generateOTPSchema.parse({
      body: req.body,
    });
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorMessages = error.errors.map((err) => ({
        field: err.path.join('.'),
        message: err.message,
      }));

      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errorMessages,
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

// Middleware to validate verify OTP request
export const validateVerifyOTP = (req: Request, res: Response, next: NextFunction) => {
  try {
    verifyOTPSchema.parse({
      body: req.body,
    });
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorMessages = error.errors.map((err) => ({
        field: err.path.join('.'),
        message: err.message,
      }));

      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errorMessages,
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

// Middleware to validate resend OTP request
export const validateResendOTP = (req: Request, res: Response, next: NextFunction) => {
  try {
    resendOTPSchema.parse({
      body: req.body,
    });
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorMessages = error.errors.map((err) => ({
        field: err.path.join('.'),
        message: err.message,
      }));

      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errorMessages,
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
