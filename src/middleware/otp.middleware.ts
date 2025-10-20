import { Request, Response, NextFunction } from 'express';
import OTPService from '../services/otp.service';

export interface OTPRequest extends Request {
  otpVerified?: boolean;
  otpData?: any;
}

/**
 * Middleware to require OTP verification for sensitive operations
 */
export const requireOTP = (
  purpose:
    | 'withdrawal'
    | 'transfer'
    | 'investment'
    | 'general'
    | 'company-savings'
    | 'company-payouts'
    | 'vip-transfer'
    | 'delete-user'
    | 'delete-company'
    | 'delete-agent'
) => {
  return async (req: OTPRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId;
      const companyId = req.companyId;

      if (!userId && !companyId) {
        return res.status(401).json({
          success: false,
          message: 'User or Company not authenticated',
        });
      }

      // Determine entity type and ID
      const entityType = userId ? 'user' : 'company';
      const entityId = userId || companyId!;

      // Check if OTP was recently verified for this purpose
      const isRecentlyVerified = await OTPService.isOTPRecentlyVerified(
        entityId, 
        entityType, 
        purpose, 
        5
      );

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
