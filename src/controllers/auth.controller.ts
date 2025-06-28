import { Request, Response } from 'express';
import AuthService from '../services/auth.service';
import { UserLoginInput, UserRegistrationInput } from '../validations/auth.validation';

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
      const loginData: UserLoginInput = req.body;

      const { user, token } = await AuthService.loginUser(loginData);

      // Set token in HTTP-only cookie
      const cookieConfig = AuthService.generateTokenCookieConfig();
      res.cookie('token', token, cookieConfig);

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
      // Clear the token cookie
      res.clearCookie('token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
      });

      res.status(200).json({
        success: true,
        message: 'Logout successful',
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Server Error' });
    }
  }
}
