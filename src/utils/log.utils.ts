import LogService from '../services/log.service';
import { Request } from 'express';

/**
 * Supported entity types: 'auth', 'deposit', 'withdrawal', 'system'
 */
export class LogUtils {
  /**
   * Log user actions (maps to auth entity for user-related actions)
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
        entity: 'auth',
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
   * Log agent actions (maps to system entity for agent-related actions)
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
        entity: 'system', // Changed from 'agent' to 'system'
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
   * Log wallet transactions (maps to deposit/withdrawal entities based on transaction type)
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
      // Map wallet transactions to appropriate entities
      const entity = transactionType === 'credit' ? 'deposit' : 'withdrawal';

      await LogService.createLog({
        action,
        entity, // Changed from 'wallet' to 'deposit' or 'withdrawal'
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

  /**
   * Log authentication success events
   */
  static async logAuthSuccess(
    action:
      | 'USER_LOGIN_SUCCESS'
      | 'USER_LOGOUT'
      | 'FORGOT_PASSWORD_REQUEST'
      | 'PASSWORD_RESET_SUCCESS',
    userId: string,
    message: string,
    metadata?: Record<string, any>,
    req?: Request
  ) {
    try {
      await LogService.createLog({
        action,
        entity: 'auth',
        userId,
        level: 'info',
        message,
        metadata,
        req,
      });
    } catch (error) {
      console.error('Failed to log auth success:', error);
    }
  }

  /**
   * Log successful deposit actions
   */
  static async logDepositSuccess(
    action: 'DEPOSIT_CREATED' | 'DEPOSIT_APPROVED' | 'ADMIN_CREDIT_AGENT',
    depositId: string,
    userId?: string,
    agentId?: string,
    adminId?: string,
    amount?: number,
    message?: string,
    req?: Request
  ) {
    try {
      await LogService.createLog({
        action,
        entity: 'deposit',
        entityId: depositId,
        userId,
        agentId,
        adminId,
        level: 'info',
        message: message || `${action} - Deposit ${depositId}`,
        metadata: {
          amount,
          type: 'deposit',
        },
        req,
      });
    } catch (error) {
      console.error('Failed to log deposit success:', error);
    }
  }

  /**
   * Log successful withdrawal actions
   */
  static async logWithdrawalSuccess(
    action: 'WITHDRAWAL_CREATED' | 'WITHDRAWAL_APPROVED_BY_AGENT' | 'WITHDRAWAL_APPROVED_BY_ADMIN',
    withdrawalId: string,
    userId?: string,
    agentId?: string,
    adminId?: string,
    amount?: number,
    message?: string,
    req?: Request
  ) {
    try {
      await LogService.createLog({
        action,
        entity: 'withdrawal',
        entityId: withdrawalId,
        userId,
        agentId,
        adminId,
        level: 'info',
        message: message || `${action} - Withdrawal ${withdrawalId}`,
        metadata: {
          amount,
          type: 'withdrawal',
        },
        req,
      });
    } catch (error) {
      console.error('Failed to log withdrawal success:', error);
    }
  }
}

export default LogUtils;
