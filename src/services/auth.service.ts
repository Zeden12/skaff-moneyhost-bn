import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { CookieOptions } from 'express';
import User, { IUser } from '../models/user.model';
import { Types } from 'mongoose';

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
        process.env.JWT_SECRET || 'fallback',
        { expiresIn: '7d' }
      );

      // Remove password from user object
      const { password: _, ...userWithoutPassword } = user.toObject();

      const userResponse = {
        ...userWithoutPassword,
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

  public static generateTokenCookieConfig(): CookieOptions {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/',
    };
  }
}
