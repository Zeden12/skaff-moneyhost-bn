import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User, { IUser } from '../models/user.model';
import { Types } from 'mongoose';
import config from '../config/env.config';
import emailService from '../utils/email.utils';

export interface IUserRegistrationData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  photoUrl?: string;
}

export interface IUserLoginData {
  email: string;
  password: string;
}

export interface IUserResponseData {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  photoUrl?: string;
  role: 'user' | 'admin';
  wallet?: string | Types.ObjectId;
  isVerified: boolean;
  isBanned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ILoginResponse {
  user: IUserResponseData;
  token: string;
}

export default class AuthService {
  public static async registerUser(userData: IUserRegistrationData): Promise<IUser> {
    try {
      const existingUser = await User.findOne({ email: userData.email });
      if (existingUser) {
        throw new Error('User with this email already exists');
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(userData.password, salt);

      const user = await User.create({
        ...userData,
        password: hashedPassword,
      });

      return user;
    } catch (error) {
      throw error;
    }
  }

  public static async loginUser(loginData: IUserLoginData): Promise<ILoginResponse> {
    try {
      const user = await User.findOne({ email: loginData.email });
      if (!user) {
        throw new Error('Invalid credentials');
      }

      const isPasswordValid = await bcrypt.compare(loginData.password, user.password);
      if (!isPasswordValid) {
        throw new Error('Invalid credentials');
      }

      if (!user.isVerified) {
        throw new Error('Your account is not verified');
      }

      if (user.isBanned) {
        throw new Error('Your account has been suspended');
      }

      // Generate JWT token
      const token = jwt.sign(
        {
          id: user._id,
          email: user.email,
          role: user.role,
        },
        config.jwtSecret,
        { expiresIn: '7d' }
      );

      // Remove password from user object
      const { password: _, ...userWithoutPassword } = user.toObject();

      const userResponse = {
        ...userWithoutPassword,
        _id: userWithoutPassword._id.toString(),
        wallet: userWithoutPassword.wallet?.toString(),
      } as IUserResponseData;

      return {
        user: userResponse,
        token,
      };
    } catch (error) {
      throw error;
    }
  }

  public static async forgotPassword(email: string): Promise<void> {
    try {
      const user = await User.findOne({ email });
      if (!user) {
        throw new Error('User with this email does not exist');
      }

      // Generate reset token
      const resetToken = crypto.randomBytes(32).toString('hex');

      // Hash token and set to resetPasswordToken field
      const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

      // Set token expiration (1 hour from now)
      const expirationDate = new Date();
      expirationDate.setMinutes(
        expirationDate.getMinutes() + parseInt(config.passwordResetExpires)
      );

      // Save token and expiration to user
      user.resetPasswordToken = hashedToken;
      user.resetPasswordExpires = expirationDate;
      await user.save();

      // Send email with reset token
      await emailService.sendPasswordResetEmail(user.email, resetToken);
    } catch (error) {
      throw error;
    }
  }

  public static async validateResetToken(token: string): Promise<IUser | null> {
    try {
      // Hash the token to compare with the stored hashed token
      const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

      // Find user with the token and check if token is still valid
      const user = await User.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: Date.now() },
      });

      if (!user) {
        throw new Error('Invalid or expired token');
      }

      return user;
    } catch (error) {
      throw error;
    }
  }

  public static async resetPassword(token: string, password: string): Promise<void> {
    try {
      // Find user with the token
      const user = await this.validateResetToken(token);
      if (!user) {
        throw new Error('Invalid or expired token');
      }

      // Update password
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      user.password = hashedPassword;
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;

      await user.save();
    } catch (error) {
      throw error;
    }
  }
}
