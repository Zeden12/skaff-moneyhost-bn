import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User, { IUser } from '../models/user.model';
import Company from '../models/company.model';
import Agent from '../models/agent.model';
import { Types } from 'mongoose';
import config from '../config/env.config';
import emailService from '../utils/email.utils';
import Wallet from '../models/wallet.model';

export interface IUserRegistrationData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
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
  phone: string;
  photoUrl?: string;
  role: 'user' | 'admin';
  wallet?: string | Types.ObjectId;
  isVerified: boolean;
  isBanned: boolean;
  createdAt: Date;
  updatedAt: Date;
  isEmailVerified: boolean;
  emailVerificationToken?: string;
}

export interface ILoginResponse {
  user: IUserResponseData;
  token: string;
}

export interface ICompanyLoginData {
  email: string;
  password: string;
}

export interface ICompanyResponseData {
  _id: string;
  name: string;
  type: string;
  location: string;
  email: string;
  wallet?: string | Types.ObjectId;
  savingsBalance: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICompanyLoginResponse {
  company: ICompanyResponseData;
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

      // Set token expiration (1 hour from now)
      const expirationDate = new Date();
      expirationDate.setMinutes(
        expirationDate.getMinutes() + parseInt(config.passwordResetExpires)
      );

      const user = await User.create({
        ...userData,
        password: hashedPassword,
        isEmailVerified: false,
        emailVerificationToken: crypto.randomBytes(32).toString('hex'),
        emailVerificationTokenExpires: expirationDate,
      });

      // Create wallet for the user and link it
      const wallet = await Wallet.create({ ownerType: 'user', ownerId: user._id, balance: 0 });
      user.wallet = wallet._id as Types.ObjectId;
      await user.save();

      // Send verification email
      await emailService.sendEmailVerificationEmail(user.email, user.emailVerificationToken!);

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

      if (!user.isEmailVerified) {
        throw new Error('Please verify your email before logging in.');
      }

      if (!user.isVerified) {
        throw new Error('Your account is not verified');
      }

      if (user.isBanned) {
        throw new Error('Your account has been suspended');
      }

      // Generate JWT token with 10-minute expiration
      const token = jwt.sign(
        {
          id: user._id,
          email: user.email,
          role: user.role,
        },
        config.jwtSecret,
        { expiresIn: '10m' }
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

  public static async forgotPassword(email: string): Promise<IUser | null> {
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

      return user;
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

  public static async resetPassword(token: string, password: string): Promise<IUser> {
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

      return user;
    } catch (error) {
      throw error;
    }
  }

  public static async verifyEmail(token: string): Promise<void> {
    const user = await User.findOne({ emailVerificationToken: token });

    if (!user) {
      throw new Error('Invalid email verification token');
    }

    if (!user.emailVerificationTokenExpires || user.emailVerificationTokenExpires < new Date()) {
      throw new Error('Email verification token has expired');
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationTokenExpires = undefined;

    await user.save();
  }

  public static async registerAgent({
    agentId,
    token,
    firstName,
    lastName,
    phone,
    password,
  }: {
    agentId: string;
    token: string;
    firstName: string;
    lastName: string;
    phone: string;
    password: string;
  }): Promise<IUser> {
    // Find agent
    const agent = await Agent.findById(agentId);
    if (!agent) {
      throw new Error('Agent not found');
    }
    if (!agent.inviteToken || agent.inviteToken !== token) {
      throw new Error('Invalid or expired invite token');
    }
    if (!agent.inviteTokenExpires || agent.inviteTokenExpires < new Date()) {
      throw new Error('Invite token has expired');
    }
    // Check if user already exists for this agent
    const existingUser = await User.findOne({ email: agent.email });
    if (existingUser) {
      throw new Error('User with this email already exists');
    }
    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    // Create user
    const user = await User.create({
      firstName,
      lastName,
      email: agent.email,
      phone,
      password: hashedPassword,
      role: 'agent',
      isEmailVerified: true,
      isVerified: true,
    });

    const agentWallet = await Wallet.create({ ownerType: 'agent', ownerId: user._id, balance: 0 });
    user.wallet = agentWallet._id as Types.ObjectId;
    await user.save();

    // Link user to agent, clear invite token
    agent.user = user._id;
    agent.inviteToken = undefined;
    agent.inviteTokenExpires = undefined;
    await agent.save();
    return user;
  }

  /**
   * Unified login for users, agents, and companies
   */
  public static async login(loginData: IUserLoginData & { userType?: 'user' | 'company' }): Promise<ILoginResponse> {
    try {
      // Try to find user first
      let user = await User.findOne({ email: loginData.email });
      let isCompany = false;
      let entityData: any = null;

      if (!user && (loginData.userType === 'company' || !loginData.userType)) {
        // Try to find company if no user found
        const company = await Company.findOne({ email: loginData.email });
        if (company) {
          isCompany = true;
          entityData = company;
        }
      } else if (user) {
        entityData = user;
      }

      if (!entityData) {
        throw new Error('Invalid credentials');
      }

      const isPasswordValid = await bcrypt.compare(loginData.password, entityData.password);
      if (!isPasswordValid) {
        throw new Error('Invalid credentials');
      }

      if (!isCompany) {
        // User-specific validation checks
        if (!user?.isEmailVerified) {
          throw new Error('Please verify your email before logging in.');
        }

        if (!user?.isVerified) {
          throw new Error('Your account is not verified');
        }

        if (user?.isBanned) {
          throw new Error('Your account has been suspended');
        }
      }

      // Generate unified JWT token
      const token = jwt.sign(
        {
          id: entityData._id,
          email: entityData.email,
          role: isCompany ? 'company' : entityData.role,
          userType: isCompany ? 'company' : 'user',
        },
        config.jwtSecret,
        { expiresIn: '10m' }
      );

      // Remove password from response
      const { password: _, ...entityWithoutPassword } = entityData.toObject();

      // Normalize response format
      const userResponse = {
        ...entityWithoutPassword,
        _id: entityWithoutPassword._id.toString(),
        wallet: entityWithoutPassword.wallet?.toString(),
        // For companies, map company fields to user-like structure
        firstName: isCompany ? entityWithoutPassword.name : entityWithoutPassword.firstName,
        lastName: isCompany ? '' : entityWithoutPassword.lastName,
        phone: isCompany ? '' : entityWithoutPassword.phone,
        role: isCompany ? 'company' : entityWithoutPassword.role,
        isVerified: isCompany ? true : entityWithoutPassword.isVerified,
        isBanned: isCompany ? false : entityWithoutPassword.isBanned,
        isEmailVerified: isCompany ? true : entityWithoutPassword.isEmailVerified,
      } as IUserResponseData;

      return {
        user: userResponse,
        token,
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Company login (legacy - now uses unified login)
   */
  public static async loginCompany(loginData: ICompanyLoginData): Promise<ICompanyLoginResponse> {
    try {
      const company = await Company.findOne({ email: loginData.email });
      if (!company) {
        throw new Error('Invalid credentials');
      }

      const isPasswordValid = await bcrypt.compare(loginData.password, company.password);
      if (!isPasswordValid) {
        throw new Error('Invalid credentials');
      }

      // Generate JWT token for company with 10-minute expiration
      const token = jwt.sign(
        {
          id: company._id,
          email: company.email,
          type: 'company',
        },
        config.jwtSecret,
        { expiresIn: '10m' }
      );

      // Remove password from company object
      const { password: _, ...companyWithoutPassword } = company.toObject();

      const companyResponse = {
        ...companyWithoutPassword,
        _id: String(companyWithoutPassword._id),
        wallet: companyWithoutPassword.wallet?.toString(),
      } as ICompanyResponseData;

      return {
        company: companyResponse,
        token,
      };
    } catch (error) {
      throw error;
    }
  }
}
