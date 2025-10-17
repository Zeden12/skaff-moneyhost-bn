import { Request, Response } from 'express';
import AuthService from '../services/auth.service';
import { WalletService } from '../services/wallet.service';
import {
  ForgotPasswordInput,
  UpdatePasswordInput,
  UserLoginInput,
  UserRegistrationInput,
} from '../validations/auth.validation';
import LogUtils from '../utils/log.utils';
import { IUser } from '../models/user.model';
import { ICompany } from '../models/company.model';
import mongoose from 'mongoose';

// Extend Express Request interface
declare global {
  namespace Express {
    interface Request {
      user?: IUser;
      company?: ICompany;
      userId?: string;
      companyId?: string;
    }
  }
}

export default class AuthController {
  public static async registerUser(req: Request, res: Response): Promise<void> {
    try {
      const userData: UserRegistrationInput = req.body;

      const user = await AuthService.registerUser(userData);

      // Return user without password
      const userResponse = user.toObject();
      delete userResponse.password;

      res.status(201).json({
        success: true,
        data: userResponse,
        message: 'User registered successfully',
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'User with this email already exists') {
        res.status(409).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Server Error' });
      }
    }
  }

  public static async loginUser(req: Request, res: Response): Promise<void> {
    try {
      const loginData: UserLoginInput & { userType?: 'user' | 'company' } = req.body;

      const { user, token } = await AuthService.login(loginData);

      // Log successful login
      try {
        await LogUtils.logUserLogin(
          user.email,
          user.role.toUpperCase() as 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
          {
            loginTime: new Date(),
            ipAddress: req.ip,
            userAgent: req.get('User-Agent'),
          }
        );
      } catch (logError) {
        console.error('Failed to log user login:', logError);
      }

      // Return the token for frontend to store in localStorage
      res.status(200).json({
        success: true,
        data: {
          user,
          token,
        },
        message: 'Login successful',
      });
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'Invalid credentials') {
          res.status(401).json({ success: false, error: error.message });
        } else if (error.message === 'Your account has been suspended') {
          res.status(403).json({ success: false, error: error.message });
        } else if (error.message === 'Your account is not verified') {
          res.status(403).json({ success: false, error: error.message });
        } else if (error.message === 'Please verify your email before logging in.') {
          res.status(403).json({ success: false, error: error.message });
        } else {
          res.status(500).json({ success: false, message: error.message, error: 'Server Error' });
        }
      } else {
        res.status(500).json({ success: false, error: 'Server Error' });
      }
    }
  }

  public static async logoutUser(req: Request, res: Response): Promise<void> {
    try {
      // Log logout if user is authenticated
      if (req.user) {
        try {
          await LogUtils.logUserLogout(
            req.user.email,
            req.user.role.toUpperCase() as 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
            {
              logoutTime: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log user logout:', logError);
        }
      }

      // Token will be removed from localStorage on frontend
      res.status(200).json({
        success: true,
        message: 'Logout successful',
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Server Error' });
    }
  }

  public static async getCurrentUser(req: Request, res: Response): Promise<void> {
    try {
      // Check for user or company attached by auth middleware
      if (!req.user && !req.company) {
        res.status(401).json({
          success: false,
          error: 'Not authenticated',
        });
        return;
      }

      let responseData;

      if (req.company) {
        // Handle company authentication
        const companyResponse = req.company.toObject();
        delete companyResponse.password;
        
        // Normalize company data to match frontend expectations
        responseData = {
          ...companyResponse,
          _id: companyResponse._id.toString(),
          wallet: companyResponse.wallet?.toString(),
          firstName: companyResponse.name,
          lastName: '',
          phone: '',
          role: 'company',
          isVerified: true,
          isBanned: false,
          isEmailVerified: true,
        };
      } else {
        // Handle user authentication
        const userResponse = req.user!.toObject();
        delete userResponse.password;
        delete userResponse.resetPasswordToken;
        delete userResponse.resetPasswordExpires;
        responseData = userResponse;
      }

      // Add cache-busting headers
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });

      res.status(200).json({
        success: true,
        data: responseData,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Server Error',
      });
    }
  }

  public static async forgotPassword(req: Request, res: Response): Promise<void> {
    try {
      const { email }: ForgotPasswordInput = req.body;

      await AuthService.forgotPassword(email);

      res.status(200).json({
        success: true,
        message: 'Password reset email sent.',
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'User with this email does not exist') {
        // Return 200 to prevent user enumeration attacks
        res.status(200).json({
          success: true,
          message: 'If an account with that email exists, we have sent a password reset link.',
        });
      } else {
        console.error('Error in forgot password:', error);
        res.status(500).json({ success: false, error: 'Server Error' });
      }
    }
  }

  public static async validateResetToken(req: Request, res: Response): Promise<void> {
    try {
      const { token } = req.params;

      const user = await AuthService.validateResetToken(token);

      if (!user) {
        res.status(400).json({
          success: false,
          error: 'Invalid or expired token',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Token is valid',
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        error: 'Invalid or expired token',
      });
    }
  }

  public static async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      const { token } = req.params;
      const { password }: UpdatePasswordInput = req.body;

      const user = await AuthService.resetPassword(token, password);

      // Log successful password reset
      if (user) {
        try {
          await LogUtils.logPasswordReset(
            user.email,
            user.role.toUpperCase() as 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
            {
              resetTime: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log password reset:', logError);
        }
      }

      res.status(200).json({
        success: true,
        message: 'Password has been reset successfully.',
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'Invalid or expired token') {
        res.status(400).json({
          success: false,
          error: 'Invalid or expired token',
        });
      } else {
        res.status(500).json({ success: false, error: 'Server Error' });
      }
    }
  }

  public static async verifyEmail(req: Request, res: Response): Promise<void> {
    try {
      const { token } = req.params;
      await AuthService.verifyEmail(token);
      res.status(200).json({
        success: true,
        message: 'Email verified successfully.',
      });
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message === 'Invalid email verification token' ||
          error.message === 'Email verification token has expired')
      ) {
        res.status(400).json({
          success: false,
          error: error.message,
        });
      } else {
        console.error('Unexpected error in verifyEmail:', error);
        res.status(500).json({
          success: false,
          error: 'Internal server error',
        });
      }
    }
  }

  public static async registerAgent(req: Request, res: Response): Promise<void> {
    try {
      const { agentId, token } = req.query as { agentId: string; token: string };
      if (!agentId || !token) {
        res.status(400).json({ message: 'Missing or invalid query parameters' });
      }

      const { firstName, lastName, phone, password } = req.body;

      const user = await AuthService.registerAgent({
        agentId,
        token,
        firstName,
        lastName,
        phone,
        password,
      });

      // Log agent registration
      try {
        await LogUtils.logAction(
          'Agent Registered',
          user.email,
          'AGENT',
          user.email,
          'AGENT',
          `${firstName} ${lastName}`,
          `Agent ${user.email} completed registration`,
          {
            registeredAt: new Date(),
            agentId,
            phone,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent'),
          }
        );
      } catch (logError) {
        console.error('Failed to log agent registration:', logError);
      }

      const userResponse = user.toObject();
      delete userResponse.password;
      res.status(201).json({
        success: true,
        data: userResponse,
        message: 'Agent registered successfully',
      });
    } catch (error) {
      if (error instanceof Error) {
        if (
          error.message === 'Agent not found' ||
          error.message === 'Invalid or expired invite token' ||
          error.message === 'Invite token has expired'
        ) {
          res.status(400).json({ success: false, error: error.message });
        } else if (error.message === 'User with this email already exists') {
          res.status(409).json({ success: false, error: error.message });
        } else {
          res.status(500).json({ success: false, error: 'Server Error' });
        }
      } else {
        res.status(500).json({ success: false, message: error, error: 'Server Error' });
      }
    }
  }

  /**
   * Company login
   */
  public static async loginCompany(req: Request, res: Response): Promise<void> {
    try {
      const loginData = req.body;

      const { company, token } = await AuthService.loginCompany(loginData);

      // Log successful company login
      try {
        await LogUtils.logUserLogin(company.email, 'COMPANY', {
          loginTime: new Date(),
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
        });
      } catch (logError) {
        console.error('Failed to log company login:', logError);
      }

      // Return the token for frontend to store in localStorage
      res.status(200).json({
        success: true,
        data: {
          company,
          token,
        },
        message: 'Company login successful',
      });
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'Invalid credentials') {
          res.status(401).json({ success: false, error: error.message });
        } else {
          res.status(500).json({ success: false, message: error.message, error: 'Server Error' });
        }
      } else {
        res.status(500).json({ success: false, error: 'Server Error' });
      }
    }
  }

  /**
   * Company logout
   */
  public static async logoutCompany(req: Request, res: Response): Promise<void> {
    try {
      // Log logout if company is authenticated
      if (req.company) {
        try {
          await LogUtils.logUserLogout(req.company.email, 'COMPANY', {
            logoutTime: new Date(),
            ipAddress: req.ip,
            userAgent: req.get('User-Agent'),
          });
        } catch (logError) {
          console.error('Failed to log company logout:', logError);
        }
      }

      // Token will be removed from localStorage on frontend
      res.status(200).json({
        success: true,
        message: 'Company logout successful',
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Server Error' });
    }
  }

  /**
   * Get current company
   */
  public static async getCurrentCompany(req: Request, res: Response): Promise<void> {
    try {
      // The company is attached to the request by the auth middleware
      if (!req.company) {
        res.status(401).json({
          success: false,
          error: 'Not authenticated',
        });
        return;
      }

      // Convert to plain object and remove sensitive fields
      const companyResponse = req.company.toObject();
      delete companyResponse.password;

      res.status(200).json({
        success: true,
        data: companyResponse,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Server Error',
      });
    }
  }

  /**
   * Get current authenticated entity (user or company)
   */
  public static async getMe(req: Request, res: Response): Promise<void> {
    try {
      // Check if it's a company
      if (req.company) {
        const companyResponse = req.company.toObject();
        delete companyResponse.password;

        // Get wallet balance for company
        const companyBalance = await WalletService.checkBalance('company', req.company._id as mongoose.Types.ObjectId);

        const responseData = {
          ...companyResponse,
          balance: companyBalance,
          userType: 'company',
          role: 'company', // Ensure role field is present for frontend routing
        };

        res.status(200).json({
          success: true,
          data: responseData,
        });
        return;
      }

      // Check if it's a user
      if (req.user) {
        const userResponse = req.user.toObject();
        delete userResponse.password;
        delete userResponse.resetPasswordToken;
        delete userResponse.resetPasswordExpires;

        // Get wallet balance for user
        const userBalance = await WalletService.checkBalance('user', req.user._id as mongoose.Types.ObjectId);

        const responseData = {
          ...userResponse,
          balance: userBalance,
          userType: 'user',
        };

        res.status(200).json({
          success: true,
          data: responseData,
        });
        return;
      }

      // Neither user nor company found
      res.status(401).json({
        success: false,
        error: 'Not authenticated',
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Server Error',
      });
    }
  }
}
