import { Request, Response } from 'express';
import OTPService from '../services/otp.service';
import { LogUtils } from '../utils/log.utils';

export class OTPController {
  /**
   * Convert lowercase role to uppercase for logging
   */
  private static mapRoleForLogging(role: string): 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY' {
    const roleMap = {
      user: 'USER' as const,
      admin: 'ADMIN' as const,
      agent: 'AGENT' as const,
      company: 'COMPANY' as const,
    };
    return roleMap[role as keyof typeof roleMap] || 'USER';
  }

  /**
   * Generate and send OTP
   */
  static async generateOTP(req: Request, res: Response): Promise<void> {
    try {
      const { purpose } = req.body;
      const userId = req.userId;

      if (!userId) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated',
        });
        return;
      }

      // Validate purpose
      const validPurposes = [
        'withdrawal',
        'transfer',
        'investment',
        'general',
        'company-savings',
        'company-payouts',
        'vip-transfer',
      ];
      if (!validPurposes.includes(purpose)) {
        res.status(400).json({
          success: false,
          message: 'Invalid OTP purpose',
        });
        return;
      }

      const result = await OTPService.createAndSendOTP(userId, purpose);

      if (result.success) {
        await LogUtils.logAction(
          'OTP Generated',
          req.user?.email || '',
          OTPController.mapRoleForLogging(req.user?.role || 'user'),
          req.user?.email || '',
          OTPController.mapRoleForLogging(req.user?.role || 'user'),
          `${req.user?.firstName || ''} ${req.user?.lastName || ''}`,
          `OTP generated for ${purpose}`
        );

        res.status(200).json({
          success: true,
          message: result.message,
          otpId: result.otpId,
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message,
        });
      }
    } catch (error) {
      console.error('Error generating OTP:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Verify OTP
   */
  static async verifyOTP(req: Request, res: Response): Promise<void> {
    try {
      const { otp, purpose } = req.body;
      const userId = req.userId;

      if (!userId) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated',
        });
        return;
      }

      if (!otp || !purpose) {
        res.status(400).json({
          success: false,
          message: 'OTP and purpose are required',
        });
        return;
      }

      const result = await OTPService.verifyOTP(userId, otp, purpose);

      if (result.success) {
        await LogUtils.logAction(
          'OTP Verified',
          req.user?.email || '',
          OTPController.mapRoleForLogging(req.user?.role || 'user'),
          req.user?.email || '',
          OTPController.mapRoleForLogging(req.user?.role || 'user'),
          `${req.user?.firstName || ''} ${req.user?.lastName || ''}`,
          `OTP verified for ${purpose}`,
          { purpose, otpId: result.otpData?._id }
        );

        res.status(200).json({
          success: true,
          message: result.message,
          data: {
            otpId: result.otpData?._id,
            metadata: result.otpData?.metadata,
          },
        });
      } else {
        await LogUtils.logAction(
          'OTP Verification Failed',
          req.user?.email || '',
          OTPController.mapRoleForLogging(req.user?.role || 'user'),
          req.user?.email || '',
          OTPController.mapRoleForLogging(req.user?.role || 'user'),
          `${req.user?.firstName || ''} ${req.user?.lastName || ''}`,
          `OTP verification failed for ${purpose}: ${result.message}`,
          { purpose, reason: result.message }
        );

        res.status(400).json({
          success: false,
          message: result.message,
        });
      }
    } catch (error) {
      console.error('Error verifying OTP:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Resend OTP
   */
  static async resendOTP(req: Request, res: Response): Promise<void> {
    try {
      const { purpose } = req.body;
      const userId = req.userId;

      if (!userId) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated',
        });
        return;
      }

      const result = await OTPService.createAndSendOTP(userId, purpose);

      if (result.success) {
        await LogUtils.logAction(
          'OTP Resent',
          req.user?.email || '',
          OTPController.mapRoleForLogging(req.user?.role || 'user'),
          req.user?.email || '',
          OTPController.mapRoleForLogging(req.user?.role || 'user'),
          `${req.user?.firstName || ''} ${req.user?.lastName || ''}`,
          `OTP resent for ${purpose}`
        );

        res.status(200).json({
          success: true,
          message: 'OTP resent successfully',
          otpId: result.otpId,
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message,
        });
      }
    } catch (error) {
      console.error('Error resending OTP:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
}

export default OTPController;
