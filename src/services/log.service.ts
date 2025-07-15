import Log, { ILog } from '../models/log.model';
import { Request } from 'express';

export interface LogInput {
  action: string;
  entity: 'deposit' | 'withdrawal' | 'auth' | 'system';
  entityId?: string;
  userId?: string;
  adminId?: string;
  agentId?: string;
  level?: 'info' | 'warning' | 'error' | 'critical';
  message: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  req?: Request;
}

export interface LogQueryParams {
  entity?: string;
  level?: string;
  userId?: string;
  adminId?: string;
  agentId?: string;
  action?: string;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

export default class LogService {
  /**
   * Create a new log entry
   */
  public static async createLog({
    action,
    entity,
    entityId,
    userId,
    adminId,
    agentId,
    level = 'info',
    message,
    metadata = {},
    ipAddress,
    userAgent,
    req,
  }: LogInput): Promise<ILog> {
    try {
      const finalIpAddress =
        ipAddress || req?.ip || req?.headers['x-forwarded-for'] || req?.connection?.remoteAddress;
      const finalUserAgent = userAgent || req?.headers['user-agent'];
      const logData: any = {
        action,
        entity,
        entityId,
        level,
        message,
        metadata,
        ipAddress: finalIpAddress,
        userAgent: finalUserAgent,
        timestamp: new Date(),
      };

      // Only include ID fields if they are provided
      if (userId) logData.userId = userId;
      if (adminId) logData.adminId = adminId;
      if (agentId) logData.agentId = agentId;

      const log = await Log.create(logData);

      return log;
    } catch (error) {
      console.error('Failed to create log:', error);
      throw error;
    }
  }

  /**
   * Get logs with filtering and pagination
   */
  public static async getLogs({
    entity,
    level,
    userId,
    adminId,
    agentId,
    action,
    startDate,
    endDate,
    page = 1,
    limit = 50,
  }: LogQueryParams): Promise<{
    logs: ILog[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    try {
      const query: any = {};

      // Build filter query
      if (entity) query.entity = entity;
      if (level) query.level = level;
      if (userId) query.userId = userId;
      if (adminId) query.adminId = adminId;
      if (agentId) query.agentId = agentId;
      if (action) query.action = { $regex: action, $options: 'i' };

      // Date range filter
      if (startDate || endDate) {
        query.timestamp = {};
        if (startDate) query.timestamp.$gte = startDate;
        if (endDate) query.timestamp.$lte = endDate;
      }

      const skip = (page - 1) * limit;

      const [logs, total] = await Promise.all([
        Log.find(query)
          .sort({ timestamp: -1 })
          .skip(skip)
          .limit(limit)
          .populate('userId', 'firstName lastName email')
          .populate('adminId', 'firstName lastName email')
          .populate('agentId', 'firstName lastName email')
          .lean(),
        Log.countDocuments(query),
      ]);

      const totalPages = Math.ceil(total / limit);

      return {
        logs,
        total,
        page,
        totalPages,
      };
    } catch (error) {
      console.error('Failed to get logs:', error);
      throw error;
    }
  }

  /**
   * Get logs by entity ID
   */
  public static async getLogsByEntityId(entityId: string, entity?: string): Promise<ILog[]> {
    try {
      const query: any = { entityId };
      if (entity) query.entity = entity;

      const logs = await Log.find(query)
        .sort({ timestamp: -1 })
        .populate('userId', 'firstName lastName email')
        .populate('adminId', 'firstName lastName email')
        .populate('agentId', 'firstName lastName email')
        .lean();

      return logs;
    } catch (error) {
      console.error('Failed to get logs by entity ID:', error);
      throw error;
    }
  }

  /**
   * Get critical logs for admin dashboard
   */
  public static async getCriticalLogs(limit = 20): Promise<ILog[]> {
    try {
      const logs = await Log.find({
        level: { $in: ['error', 'critical'] },
      })
        .sort({ timestamp: -1 })
        .limit(limit)
        .populate('userId', 'firstName lastName email')
        .populate('adminId', 'firstName lastName email')
        .populate('agentId', 'firstName lastName email')
        .lean();

      return logs;
    } catch (error) {
      console.error('Failed to get critical logs:', error);
      throw error;
    }
  }

  /**
   * Get deposit/withdrawal activity summary
   */
  public static async getActivitySummary(days = 7): Promise<{
    deposits: number;
    withdrawals: number;
    errors: number;
    totalTransactions: number;
  }> {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const [deposits, withdrawals, errors] = await Promise.all([
        Log.countDocuments({
          entity: 'deposit',
          timestamp: { $gte: startDate },
        }),
        Log.countDocuments({
          entity: 'withdrawal',
          timestamp: { $gte: startDate },
        }),
        Log.countDocuments({
          level: { $in: ['error', 'critical'] },
          timestamp: { $gte: startDate },
        }),
      ]);

      return {
        deposits,
        withdrawals,
        errors,
        totalTransactions: deposits + withdrawals,
      };
    } catch (error) {
      console.error('Failed to get activity summary:', error);
      throw error;
    }
  }

  /**
   * Log deposit-related actions
   */
  public static async logDepositAction({
    action,
    depositId,
    userId,
    agentId,
    adminId,
    amount,
    status,
    level = 'info',
    message,
    req,
  }: {
    action: string;
    depositId: string;
    userId?: string;
    agentId?: string;
    adminId?: string;
    amount?: number;
    status?: string;
    level?: 'info' | 'warning' | 'error' | 'critical';
    message: string;
    req?: Request;
  }): Promise<ILog> {
    return this.createLog({
      action,
      entity: 'deposit',
      entityId: depositId,
      userId,
      agentId,
      adminId,
      level,
      message,
      metadata: {
        amount,
        status,
        type: 'deposit',
      },
      req,
    });
  }

  /**
   * Log withdrawal-related actions
   */
  public static async logWithdrawalAction({
    action,
    withdrawalId,
    userId,
    agentId,
    adminId,
    amount,
    status,
    level = 'info',
    message,
    req,
  }: {
    action: string;
    withdrawalId: string;
    userId?: string;
    agentId?: string;
    adminId?: string;
    amount?: number;
    status?: string;
    level?: 'info' | 'warning' | 'error' | 'critical';
    message: string;
    req?: Request;
  }): Promise<ILog> {
    return this.createLog({
      action,
      entity: 'withdrawal',
      entityId: withdrawalId,
      userId,
      agentId,
      adminId,
      level,
      message,
      metadata: {
        amount,
        status,
        type: 'withdrawal',
      },
      req,
    });
  }

  /**
   * Log authentication-related actions (login, logout, forgot password, reset password)
   */
  public static async logAuthAction({
    action,
    userId,
    level = 'info',
    message,
    req,
  }: {
    action: string;
    userId?: string;
    level?: 'info' | 'warning' | 'error' | 'critical';
    message: string;
    req?: Request;
  }): Promise<ILog> {
    return this.createLog({
      action,
      entity: 'auth',
      userId,
      level,
      message,
      req,
    });
  }

  /**
   * Get admin dashboard logs - only successful actions
   */
  public static async getAdminDashboardLogs(params: {
    page?: number;
    limit?: number;
    startDate?: Date;
    endDate?: Date;
    entity?: string;
    action?: string;
  }): Promise<{
    logs: ILog[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    const { page = 1, limit = 50, startDate, endDate, entity, action } = params;

    const query: any = {
      level: 'info', // Only successful actions
      action: {
        $in: [
          'USER_LOGIN_SUCCESS',
          'USER_LOGOUT',
          'FORGOT_PASSWORD_REQUEST',
          'PASSWORD_RESET_SUCCESS',
          'DEPOSIT_CREATED',
          'DEPOSIT_APPROVED',
          'ADMIN_CREDIT_AGENT',
          'WITHDRAWAL_CREATED',
          'WITHDRAWAL_APPROVED_BY_AGENT',
          'WITHDRAWAL_APPROVED_BY_ADMIN',
        ],
      },
    };

    if (entity) query.entity = entity;
    if (action) query.action = { $regex: action, $options: 'i' };

    // Date range filter
    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = startDate;
      if (endDate) query.timestamp.$lte = endDate;
    }

    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      Log.find(query)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'firstName lastName email role')
        .populate('adminId', 'firstName lastName email role')
        .populate('agentId', 'firstName lastName email role')
        .lean(),
      Log.countDocuments(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      logs,
      total,
      page,
      totalPages,
    };
  }

  /**
   * Get activity summary for admin dashboard
   */
  public static async getAdminActivitySummary(days = 7): Promise<{
    totalLogins: number;
    totalLogouts: number;
    totalPasswordResets: number;
    totalDeposits: number;
    totalWithdrawals: number;
    totalTransactions: number;
    recentActivity: ILog[];
  }> {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const [
        totalLogins,
        totalLogouts,
        totalPasswordResets,
        totalDeposits,
        totalWithdrawals,
        recentActivity,
      ] = await Promise.all([
        Log.countDocuments({
          action: 'USER_LOGIN_SUCCESS',
          timestamp: { $gte: startDate },
        }),
        Log.countDocuments({
          action: 'USER_LOGOUT',
          timestamp: { $gte: startDate },
        }),
        Log.countDocuments({
          action: { $in: ['FORGOT_PASSWORD_REQUEST', 'PASSWORD_RESET_SUCCESS'] },
          timestamp: { $gte: startDate },
        }),
        Log.countDocuments({
          entity: 'deposit',
          level: 'info',
          timestamp: { $gte: startDate },
        }),
        Log.countDocuments({
          entity: 'withdrawal',
          level: 'info',
          timestamp: { $gte: startDate },
        }),
        Log.find({
          level: 'info',
          action: {
            $in: [
              'USER_LOGIN_SUCCESS',
              'USER_LOGOUT',
              'FORGOT_PASSWORD_REQUEST',
              'PASSWORD_RESET_SUCCESS',
              'DEPOSIT_CREATED',
              'DEPOSIT_APPROVED',
              'WITHDRAWAL_CREATED',
              'WITHDRAWAL_APPROVED_BY_AGENT',
              'WITHDRAWAL_APPROVED_BY_ADMIN',
            ],
          },
          timestamp: { $gte: startDate },
        })
          .sort({ timestamp: -1 })
          .limit(20)
          .populate('userId', 'firstName lastName email role')
          .populate('adminId', 'firstName lastName email role')
          .populate('agentId', 'firstName lastName email role')
          .lean(),
      ]);

      return {
        totalLogins,
        totalLogouts,
        totalPasswordResets,
        totalDeposits,
        totalWithdrawals,
        totalTransactions: totalDeposits + totalWithdrawals,
        recentActivity,
      };
    } catch (error) {
      console.error('Failed to get admin activity summary:', error);
      throw error;
    }
  }
}
