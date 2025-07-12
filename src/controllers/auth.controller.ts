import { Request, Response } from 'express';
import AuthService from '../services/auth.service';
import LogService from '../services/log.service';
import {
  UserLoginInput,
  UserRegistrationInput,
  ForgotPasswordInput,
  UpdatePasswordInput,
} from '../validations/auth.validation';
import { tokenCookieConfig, clearCookieConfig } from '../config/cookie.config';

export default class AuthController {
  public static async registerUser(req: Request, res: Response): Promise<void> {
    try {
      const userData: UserRegistrationInput = req.body;

      const user = await AuthService.registerUser(userData);

      // // Log user registration
      // await LogService.logAuthAction({
      //   action: 'USER_REGISTERED',
      //   userId: (user as any)._id.toString(),
      //   message: `User registered with email: ${userData.email}`,
      //   req,
      // });

      // Return user without password
      const userResponse = user.toObject();
      delete userResponse.password;

      res.status(201).json({
        success: true,
        data: userResponse,
        message: 'User registered successfully',
      });
    } catch (error) {
      // Log registration failure
      // await LogService.logAuthAction({
      //   action: 'USER_REGISTRATION_FAILED',
      //   level: 'error',
      //   message: `Failed to register user with email: ${req.body.email} - ${(error as Error).message}`,
      //   req,
      // });

      if (error instanceof Error && error.message === 'User with this email already exists') {
        res.status(409).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Server Error' });
      }
    }
  }

  public static async loginUser(req: Request, res: Response): Promise<void> {
    try {
      const loginData: UserLoginInput = req.body;

      const { user, token } = await AuthService.loginUser(loginData);

      // Log successful login
      await LogService.logAuthAction({
        action: 'USER_LOGIN_SUCCESS',
        userId: (user as any)._id.toString(),
        message: `User logged in successfully: ${loginData.email}`,
        req,
      });

      // Set token in HTTP-only cookie
      res.cookie('token', token, tokenCookieConfig);

      res.status(200).json({
        success: true,
        data: {
          user,
          token,
        },
        message: 'Login successful',
      });
    } catch (error) {
      // Log login failure
      // await LogService.logAuthAction({
      //   action: 'USER_LOGIN_FAILED',
      //   level: 'warning',
      //   message: `Failed login attempt for email: ${req.body.email} - ${(error as Error).message}`,
      //   req,
      // });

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
      const userId = (req as any).userId || (req.user as any)?._id;

      // Log logout
      if (userId) {
        await LogService.logAuthAction({
          action: 'USER_LOGOUT',
          userId: userId.toString(),
          message: `User logged out successfully`,
          req,
        });
      }

      // Clear the token cookie
      res.clearCookie('token', clearCookieConfig);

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
      // The user is attached to the request by the auth middleware
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Not authenticated',
        });
        return;
      }

      // Convert to plain object and remove sensitive fields
      const userResponse = req.user.toObject();
      delete userResponse.password;
      delete userResponse.resetPasswordToken;
      delete userResponse.resetPasswordExpires;

      res.status(200).json({
        success: true,
        data: userResponse,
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

      await AuthService.resetPassword(token, password);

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
      const { agentId, token, firstName, lastName, password } = req.body;
      const user = await AuthService.registerAgent({
        agentId,
        token,
        firstName,
        lastName,
        password,
      });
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
}
