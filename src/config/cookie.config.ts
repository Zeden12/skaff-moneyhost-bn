import { CookieOptions } from 'express';
import config from './env.config';

export const tokenCookieConfig: CookieOptions = {
  httpOnly: true,
  secure: config.isProduction,
  sameSite: 'strict',
  maxAge: 10 * 60 * 1000, // 10 minutes
  path: '/',
};

export const clearCookieConfig: CookieOptions = {
  httpOnly: true,
  secure: config.isProduction,
  sameSite: 'strict',
  path: '/',
};
