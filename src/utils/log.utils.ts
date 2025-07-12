import LogService from '../services/log.service';
import { Request } from 'express';

export class LogUtils {
  /**
   * Log user actions
   */
  static async logUserAction(
    action: string,
    userId: string,
    message: string,
    metadata?: Record<string, any>,
    req?: Request
  ) {
    try {
      await LogService.createLog({
        action,
        entity: 'user',
        userId,
        message,
        metadata,
        req,
      });
    } catch (error) {
      console.error('Failed to log user action:', error);
    }
  }

  /**
   * Log admin actions
   */
  static async logAdminAction(
    action: string,
    adminId: string,
    message: string,
    metadata?: Record<string, any>,
    req?: Request
  ) {
    try {
      await LogService.createLog({
        action,
        entity: 'system',
        adminId,
        message,
        metadata,
        req,
      });
    } catch (error) {
      console.error('Failed to log admin action:', error);
    }
  }

  /**
   * Log agent actions
   */
  static async logAgentAction(
    action: string,
    agentId: string,
    message: string,
    metadata?: Record<string, any>,
    req?: Request
  ) {
    try {
      await LogService.createLog({
        action,
        entity: 'agent',
        agentId,
        message,
        metadata,
        req,
      });
    } catch (error) {
      console.error('Failed to log agent action:', error);
    }
  }

  /**
   * Log security events
   */
  static async logSecurityEvent(
    action: string,
    message: string,
    level: 'warning' | 'error' | 'critical' = 'warning',
    metadata?: Record<string, any>,
    req?: Request
  ) {
    try {
      await LogService.createLog({
        action,
        entity: 'system',
        level,
        message,
        metadata,
        req,
      });
    } catch (error) {
      console.error('Failed to log security event:', error);
    }
  }

  /**
   * Log wallet transactions
   */
  static async logWalletTransaction(
    action: string,
    userId: string,
    amount: number,
    transactionType: 'credit' | 'debit',
    message: string,
    metadata?: Record<string, any>,
    req?: Request
  ) {
    try {
      await LogService.createLog({
        action,
        entity: 'wallet',
        userId,
        message,
        metadata: {
          amount,
          transactionType,
          ...metadata,
        },
        req,
      });
    } catch (error) {
      console.error('Failed to log wallet transaction:', error);
    }
  }

  /**
   * Log failed attempts (for security monitoring)
   */
  static async logFailedAttempt(
    action: string,
    identifier: string,
    message: string,
    metadata?: Record<string, any>,
    req?: Request
  ) {
    try {
      await LogService.createLog({
        action,
        entity: 'system',
        level: 'warning',
        message,
        metadata: {
          identifier,
          ...metadata,
        },
        req,
      });
    } catch (error) {
      console.error('Failed to log failed attempt:', error);
    }
  }

  /**
   * Log system performance metrics
   */
  static async logPerformanceMetric(
    action: string,
    metric: string,
    value: number,
    unit: string,
    metadata?: Record<string, any>
  ) {
    try {
      await LogService.createLog({
        action,
        entity: 'system',
        message: `Performance metric: ${metric} = ${value} ${unit}`,
        metadata: {
          metric,
          value,
          unit,
          ...metadata,
        },
      });
    } catch (error) {
      console.error('Failed to log performance metric:', error);
    }
  }

  /**
   * Log database operations
   */
  static async logDatabaseOperation(
    action: string,
    collection: string,
    operation: string,
    success: boolean,
    message: string,
    metadata?: Record<string, any>
  ) {
    try {
      await LogService.createLog({
        action,
        entity: 'system',
        level: success ? 'info' : 'error',
        message,
        metadata: {
          collection,
          operation,
          success,
          ...metadata,
        },
      });
    } catch (error) {
      console.error('Failed to log database operation:', error);
    }
  }
}

export default LogUtils;
