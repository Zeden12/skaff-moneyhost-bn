import crypto from 'crypto';
import OTP, { IOTP } from '../models/otp.model';
import User from '../models/user.model';
import emailService from '../utils/email.utils';

export class OTPService {
  /**
   * Generate a 6-digit OTP
   */
  private static generateOTP(): string {
    return crypto.randomInt(100000, 999999).toString();
  }

  /**
   * Create and send OTP for a specific purpose
   */
  static async createAndSendOTP(
    userId: string,
    purpose:
      | 'withdrawal'
      | 'transfer'
      | 'investment'
      | 'general'
      | 'company-savings'
      | 'company-payouts'
      | 'vip-transfer'
  ): Promise<{ success: boolean; message: string; otpId?: string }> {
    try {
      // Get user details
      const user = await User.findById(userId);
      if (!user) {
        return { success: false, message: 'User not found' };
      }

      // Check if there's an existing unverified OTP for this user and purpose
      const existingOTP = await OTP.findOne({
        userId,
        purpose,
        verified: false,
        expiresAt: { $gt: new Date() },
      });

      if (existingOTP) {
        // If OTP was created less than 2 minutes ago, don't send new one
        const timeSinceCreation = Date.now() - existingOTP.createdAt.getTime();
        if (timeSinceCreation < 2 * 60 * 1000) {
          return {
            success: false,
            message: 'Please wait before requesting a new OTP',
          };
        }

        // Delete existing OTP
        await OTP.deleteOne({ _id: existingOTP._id });
      }

      // Generate new OTP
      const otpCode = this.generateOTP();
      // Save OTP record to DB
      await OTP.create({
        userId,
        email: user.email,
        otp: otpCode,
        purpose,
      });

      // Send OTP via email
      const subject = this.getEmailSubject(purpose);
      const emailContent = this.getEmailContent(
        otpCode,
        purpose,
        `${user.firstName} ${user.lastName}`
      );

      await emailService.sendEmail({ to: user.email, subject, html: emailContent });

      return {
        success: true,
        message: 'OTP sent successfully',
      };
    } catch (error) {
      console.error('Error creating OTP:', error);
      return { success: false, message: 'Failed to create OTP' };
    }
  }

  /**
   * Verify OTP
   */
  static async verifyOTP(
    userId: string,
    otpCode: string,
    purpose:
      | 'withdrawal'
      | 'transfer'
      | 'investment'
      | 'general'
      | 'company-savings'
      | 'company-payouts'
      | 'vip-transfer'
  ): Promise<{ success: boolean; message: string; otpData?: IOTP }> {
    try {
      // Find the OTP record
      const otpRecord = await OTP.findOne({
        userId,
        purpose,
        verified: false,
        expiresAt: { $gt: new Date() },
      });

      if (!otpRecord) {
        return { success: false, message: 'Invalid or expired OTP' };
      }

      // Check if max attempts exceeded
      if (otpRecord.attempts >= otpRecord.maxAttempts) {
        await OTP.deleteOne({ _id: otpRecord._id });
        return { success: false, message: 'Maximum OTP attempts exceeded' };
      }

      // Increment attempts
      otpRecord.attempts += 1;
      await otpRecord.save();

      // Verify OTP
      if (otpRecord.otp !== otpCode) {
        return { success: false, message: 'Invalid OTP' };
      }

      // Mark as verified
      otpRecord.verified = true;
      await otpRecord.save();

      return {
        success: true,
        message: 'OTP verified successfully',
        otpData: otpRecord,
      };
    } catch (error) {
      console.error('Error verifying OTP:', error);
      return { success: false, message: 'Failed to verify OTP' };
    }
  }

  /**
   * Check if OTP was recently verified for a specific purpose
   */
  static async isOTPRecentlyVerified(
    userId: string,
    purpose:
      | 'withdrawal'
      | 'transfer'
      | 'investment'
      | 'general'
      | 'company-savings'
      | 'company-payouts'
      | 'vip-transfer',
    withinMinutes: number = 5
  ): Promise<boolean> {
    try {
      const recentTime = new Date(Date.now() - withinMinutes * 60 * 1000);
      const recentOTP = await OTP.findOne({
        userId,
        purpose,
        verified: true,
        updatedAt: { $gte: recentTime },
      });

      return !!recentOTP;
    } catch (error) {
      console.error('Error checking recent OTP:', error);
      return false;
    }
  }

  /**
   * Clean up expired and verified OTPs
   */
  static async cleanupOTPs(): Promise<void> {
    try {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

      // Delete expired OTPs
      await OTP.deleteMany({
        expiresAt: { $lt: now },
      });

      // Delete verified OTPs older than 1 hour
      await OTP.deleteMany({
        verified: true,
        updatedAt: { $lt: oneHourAgo },
      });
    } catch (error) {
      console.error('Error cleaning up OTPs:', error);
    }
  }

  /**
   * Get email subject based on purpose
   */
  private static getEmailSubject(purpose: string): string {
    const subjects = {
      withdrawal: 'Withdrawal Verification Code',
      transfer: 'Money Transfer Verification Code',
      investment: 'Investment Verification Code',
      general: 'Verification Code',
      'company-savings': 'Company Savings Verification Code',
      'company-payouts': 'Company Payouts Verification Code',
      'vip-transfer': 'VIP Transfer Verification Code',
    };
    return subjects[purpose as keyof typeof subjects] || 'Verification Code';
  }

  /**
   * Get email content based on purpose
   */
  private static getEmailContent(otp: string, purpose: string, userName: string): string {
    const baseContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Verification Required</h2>
        <p>Hi ${userName},</p>
        <p>You are attempting to perform a ${purpose} operation. Please use the following verification code:</p>
        
        <div style="background-color: #f5f5f5; padding: 20px; text-align: center; margin: 20px 0;">
          <h1 style="color: #333; font-size: 32px; margin: 0;">${otp}</h1>
        </div>
        
        <p>This code will expire in 10 minutes.</p>
        
        <p>If you didn't request this, please ignore this email or contact support.</p>
        
        <p>Best regards,<br>Skaffmh Team</p>
      </div>
    `;

    return baseContent;
  }

  /**
   * Get additional content based on metadata
   */
  private static getMetadataContent(purpose: string, metadata?: any): string {
    if (!metadata) return '';

    switch (purpose) {
      case 'withdrawal':
        return metadata.amount
          ? `<p><strong>Withdrawal Amount:</strong> $${metadata.amount.toFixed(2)}</p>`
          : '';
      case 'transfer':
        return metadata.amount
          ? `<p><strong>Transfer Amount:</strong> $${metadata.amount.toFixed(2)}</p>`
          : '';
      case 'investment':
        return metadata.amount
          ? `<p><strong>Investment Amount:</strong> $${metadata.amount.toFixed(2)}</p>`
          : '';
      default:
        return '';
    }
  }
}

export default OTPService;
