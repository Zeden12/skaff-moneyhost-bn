import { Request, Response, NextFunction } from 'express';
import OTPService from '../services/otp.service';

export interface OTPRequest extends Request {
  otpVerified?: boolean;
  otpData?: any;
}

/**
 * Middleware to require OTP verification for sensitive operations
 */
export const requireOTP = (purpose: 'withdrawal' | 'transfer' | 'investment' | 'general') => {
  return async (req: OTPRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated',
        });
      }

      // Check if OTP was recently verified for this purpose
      const isRecentlyVerified = await OTPService.isOTPRecentlyVerified(userId, purpose, 5);

      if (!isRecentlyVerified) {
        return res.status(403).json({
          success: false,
          message: 'OTP verification required',
          requireOTP: true,
          purpose,
        });
      }

      // Mark request as OTP verified
      req.otpVerified = true;
      next();
    } catch (error) {
      console.error('Error in OTP middleware:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  };
};

/**
 * Middleware to check if operation amount requires OTP
 */
export const requireOTPForAmount = (
  purpose: 'withdrawal' | 'transfer' | 'investment',
  amountField: string = 'amount',
  threshold: number = 0
) => {
  return async (req: OTPRequest, res: Response, next: NextFunction) => {
    try {
      const amount = req.body[amountField];
      console.log(req.userId);
      const userId = req.userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated',
        });
      }

      // If amount is below threshold, skip OTP requirement
      if (!amount || amount < threshold) {
        req.otpVerified = true;
        return next();
      }

      // Check if OTP was recently verified for this purpose
      const isRecentlyVerified = await OTPService.isOTPRecentlyVerified(userId, purpose, 5);

      if (!isRecentlyVerified) {
        return res.status(403).json({
          success: false,
          message: `OTP verification required for ${purpose} amounts of $${threshold} or more`,
          requireOTP: true,
          purpose,
          threshold,
          amount,
        });
      }

      // Mark request as OTP verified
      req.otpVerified = true;
      next();
    } catch (error) {
      console.error('Error in OTP amount middleware:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  };
};
