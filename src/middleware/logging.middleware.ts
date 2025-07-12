import { Request, Response, NextFunction } from 'express';
import LogService from '../services/log.service';

export interface LoggingRequest extends Request {
  startTime?: number;
}

/**
 * Middleware to log HTTP requests
 */
export const requestLogger = (req: LoggingRequest, res: Response, next: NextFunction) => {
  req.startTime = Date.now();

  const originalSend = res.send;
  res.send = function (data) {
    const duration = Date.now() - (req.startTime || Date.now());

    // Log request completion
    LogService.createLog({
      action: 'HTTP_REQUEST',
      entity: 'system',
      level: res.statusCode >= 400 ? 'warning' : 'info',
      message: `${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`,
      metadata: {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        duration,
        userAgent: req.headers['user-agent'],
        ip: req.ip,
      },
      req,
    }).catch((error) => {
      console.error('Failed to log HTTP request:', error);
    });

    return originalSend.call(this, data);
  };

  next();
};

/**
 * Middleware to log unhandled errors
 */
export const errorLogger = (error: Error, req: Request, res: Response, next: NextFunction) => {
  // Log the error
  LogService.createLog({
    action: 'UNHANDLED_ERROR',
    entity: 'system',
    level: 'error',
    message: `Unhandled error: ${error.message}`,
    metadata: {
      error: error.name,
      stack: error.stack,
      method: req.method,
      path: req.path,
      body: req.body,
      query: req.query,
      params: req.params,
    },
    req,
  }).catch((logError) => {
    console.error('Failed to log error:', logError);
  });

  // Continue with the error handling
  next(error);
};

/**
 * Middleware to log critical system events
 */
export const logCriticalEvent = async (
  action: string,
  message: string,
  metadata?: Record<string, any>,
  req?: Request
) => {
  try {
    await LogService.createLog({
      action,
      entity: 'system',
      level: 'critical',
      message,
      metadata,
      req,
    });
  } catch (error) {
    console.error('Failed to log critical event:', error);
  }
};

export default {
  requestLogger,
  errorLogger,
  logCriticalEvent,
};
