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
      const companyId = req.companyId;

      if (!userId && !companyId) {
        res.status(401).json({
          success: false,
          message: 'User or Company not authenticated',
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
        'delete-user',
        'delete-company',
        'delete-agent',
      ];
      if (!validPurposes.includes(purpose)) {
        res.status(400).json({
          success: false,
          message: 'Invalid OTP purpose',
        });
        return;
      }

      // Determine entity type and ID
      const entityType = userId ? 'user' : 'company';
      const entityId = userId || companyId!;

      const result = await OTPService.createAndSendOTP(entityId, entityType, purpose);

      if (result.success) {
        const entity = req.user || req.company;
        const email = entity?.email || '';
        const role = req.user?.role || 'company';
        const name = req.user 
          ? `${req.user.firstName} ${req.user.lastName}` 
          : req.company?.name || '';

        await LogUtils.logAction(
          'OTP Generated',
          email,
          OTPController.mapRoleForLogging(role),
          email,
          OTPController.mapRoleForLogging(role),
          name,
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
      const companyId = req.companyId;

      if (!userId && !companyId) {
        res.status(401).json({
          success: false,
          message: 'User or Company not authenticated',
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

      // Determine entity type and ID
      const entityType = userId ? 'user' : 'company';
      const entityId = userId || companyId!;

      const result = await OTPService.verifyOTP(entityId, entityType, otp, purpose);

      if (result.success) {
        const entity = req.user || req.company;
        const email = entity?.email || '';
        const role = req.user?.role || 'company';
        const name = req.user 
          ? `${req.user.firstName} ${req.user.lastName}` 
          : req.company?.name || '';

        await LogUtils.logAction(
          'OTP Verified',
          email,
          OTPController.mapRoleForLogging(role),
          email,
          OTPController.mapRoleForLogging(role),
          name,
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
        const entity = req.user || req.company;
        const email = entity?.email || '';
        const role = req.user?.role || 'company';
        const name = req.user 
          ? `${req.user.firstName} ${req.user.lastName}` 
          : req.company?.name || '';

        await LogUtils.logAction(
          'OTP Verification Failed',
          email,
          OTPController.mapRoleForLogging(role),
          email,
          OTPController.mapRoleForLogging(role),
          name,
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
      const companyId = req.companyId;

      if (!userId && !companyId) {
        res.status(401).json({
          success: false,
          message: 'User or Company not authenticated',
        });
        return;
      }

      // Determine entity type and ID
      const entityType = userId ? 'user' : 'company';
      const entityId = userId || companyId!;

      const result = await OTPService.createAndSendOTP(entityId, entityType, purpose);

      if (result.success) {
        const entity = req.user || req.company;
        const email = entity?.email || '';
        const role = req.user?.role || 'company';
        const name = req.user 
          ? `${req.user.firstName} ${req.user.lastName}` 
          : req.company?.name || '';

        await LogUtils.logAction(
          'OTP Resent',
          email,
          OTPController.mapRoleForLogging(role),
          email,
          OTPController.mapRoleForLogging(role),
          name,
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
