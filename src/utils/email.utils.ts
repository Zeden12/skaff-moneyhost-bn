import nodemailer from 'nodemailer';
import config from '../config/env.config';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
}

class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: config.emailHost,
      port: parseInt(config.emailPort),
      secure: config.emailSecure === 'true',
      auth: {
        user: config.emailUser,
        pass: config.emailPassword,
      },
    });
  }

  async sendEmail({ to, subject, html }: EmailOptions): Promise<void> {
    const mailOptions = {
      from: `${config.emailFromName} <${config.emailFromAddress}>`,
      to,
      subject,
      html,
    };

    try {
      await this.transporter.sendMail(mailOptions);
    } catch (error) {
      console.error('Error sending email:', error);
      throw new Error('Failed to send email');
    }
  }

  async sendPasswordResetEmail(email: string, resetToken: string): Promise<void> {
    const resetUrl = `${config.clientUrl}/api/auth/reset-password/${resetToken}`;

    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <h2>Password Reset Request</h2>
        <p>You requested a password reset for your account. Please click the button below to reset your password:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetUrl}" style="background-color: rgb(14, 40, 68); color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">Reset Password</a>
        </div>
        <p>If you did not request this password reset, please ignore this email and your password will remain unchanged.</p>
        <p>This link will expire in 1 hour.</p>
      </div>
    `;

    await this.sendEmail({
      to: email,
      subject: 'Password Reset Request',
      html,
    });
  }

  async sendEmailVerificationEmail(email: string, verificationToken: string): Promise<void> {
    const verifyUrl = `${config.clientUrl}/api/auth/verify-email/${verificationToken}`;
    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <h2>Email Verification</h2>
        <p>Thank you for registering. Please click the button below to verify your email address:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${verifyUrl}" style="background-color:rgb(14, 40, 68); color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">Verify Email</a>
        </div>
        <p>If you did not create an account, please ignore this email.</p>
      </div>
    `;
    await this.sendEmail({
      to: email,
      subject: 'Verify Your Email Address',
      html,
    });
  }

  async sendAgentInviteEmail(email: string, registrationLink: string): Promise<void> {
    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <h2>Agent Invitation</h2>
        <p>You have been invited to join as an agent. Please click the button below to complete your registration:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${registrationLink}" style="background-color: rgb(14, 40, 68); color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">Register as Agent</a>
        </div>
        <p>If you did not expect this invitation, you can ignore this email.</p>
      </div>
    `;
    await this.sendEmail({
      to: email,
      subject: 'Agent Registration Invitation',
      html,
    });
  }

  async sendUserApprovalEmail(email: string, firstName: string): Promise<void> {
    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <h2>Account Approved</h2>
        <p>Dear ${firstName},</p>
        <p>Congratulations! Your account has been approved by an administrator.</p>
        <p>You can now access all features of the Skaff Money Host platform.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${config.clientUrl}/login" style="background-color: rgb(14, 40, 68); color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">Login to Your Account</a>
        </div>
        <p>Thank you for choosing Skaff Money Host!</p>
      </div>
    `;
    await this.sendEmail({
      to: email,
      subject: 'Account Approved - Skaff Money Host',
      html,
    });
  }

  async sendUserRejectionEmail(email: string, firstName: string, reason?: string): Promise<void> {
    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <h2>Account Verification Update</h2>
        <p>Dear ${firstName},</p>
        <p>We regret to inform you that your account verification was not approved at this time.</p>
        ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ''}
        <p>You may contact our support team if you have any questions or would like to resubmit your application with corrected information.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${config.clientUrl}/contact" style="background-color: rgb(14, 40, 68); color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">Contact Support</a>
        </div>
        <p>Thank you for your understanding.</p>
      </div>
    `;
    await this.sendEmail({
      to: email,
      subject: 'Account Verification Update - Skaff Money Host',
      html,
    });
  }
}

export default new EmailService();
