import { Request, Response } from 'express';
import AuthService from '../services/auth.service';
import { UserRegistrationInput } from '../validations/auth.validation';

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
}
