import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User, { IUser } from '../models/user.model';
import Company, { ICompany } from '../models/company.model';
import config from '../config/env.config';

interface JwtPayload {
  id: string;
  email: string;
  role: string;
  type?: 'user' | 'company'; // Add type to distinguish between user and company tokens
}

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

export const protect = async (req: Request, res: Response, next: NextFunction) => {
  let token;

  // Check for token in cookies
  if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }
  //check authorization header as fallback
  else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Not authorized to access this route',
    });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;

    // Check if this is a company token
    if (decoded.type === 'company' || decoded.role === 'company') {
      // Handle company authentication
      const company = (await Company.findById(decoded.id)) as ICompany | null;
      if (!company) {
        return res.status(401).json({
          success: false,
          error: 'Company no longer exists',
        });
      }

      // Add company to request object
      req.company = company;
      req.companyId = (company._id as any).toString();
      next();
    } else {
      // Handle user authentication
      const user = (await User.findById(decoded.id)) as IUser | null;
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'User no longer exists',
        });
      }

      // Check if user is banned
      if (user.isBanned) {
        return res.status(403).json({
          success: false,
          error: 'Your account has been suspended',
        });
      }

      // Add user to request object
      req.user = user;
      req.userId = user._id.toString();
      next();
    }
  } catch (error) {
    return res.status(401).json({
      success: false,
      error: 'Not authorized to access this route',
    });
  }
};

export const isAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      error: 'Admin access required',
    });
  }
  next();
};

export const isAgent = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user || req.user.role !== 'agent') {
    return res.status(403).json({
      success: false,
      error: 'Agent access required',
    });
  }
  next();
};

export const isUser = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user || req.user.role !== 'user') {
    return res.status(403).json({
      success: false,
      error: 'User access required',
    });
  }
  next();
};

export const isCompany = (req: Request, res: Response, next: NextFunction) => {
  if (!req.company) {
    return res.status(403).json({
      success: false,
      error: 'Company access required',
    });
  }
  next();
};

// Company authentication middleware
export const protectCompany = async (req: Request, res: Response, next: NextFunction) => {
  let token;

  // Check for token in cookies
  if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }
  // Check authorization header as fallback
  else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Not authorized to access this route',
    });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;

    // Check if this is a company token
    if (decoded.role !== 'company') {
      return res.status(401).json({
        success: false,
        error: 'Invalid token type',
      });
    }

    // Check if company still exists
    const company = (await Company.findById(decoded.id)) as ICompany | null;
    if (!company) {
      return res.status(401).json({
        success: false,
        error: 'Company no longer exists',
      });
    }

    // Add company to request object
    req.company = company;
    req.companyId = (company._id as any).toString();
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      error: 'Not authorized to access this route',
    });
  }
};
