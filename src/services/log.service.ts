import Log, { ILog } from '../models/log.model';

export interface CreateLogInput {
  actionType: string;
  performedBy: {
    email: string;
    role: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY';
  };
  target: {
    email: string | null;
    role: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY';
    name: string | null;
  };
  message: string;
  details?: Record<string, any> | string | null;
}

export interface LogQueryParams {
  actionType?: string;
  performedBy?: string; // email
  target?: string; // email
  role?: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY';
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
}

export default class LogService {
  /**
   * Create a new log entry
   */
  public static async createLog(input: CreateLogInput): Promise<ILog> {
    try {
      const log = await Log.create(input);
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
    actionType,
    performedBy,
    target,
    role,
    from,
    to,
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
      if (actionType) {
        query.actionType = { $regex: actionType, $options: 'i' };
      }

      if (performedBy) {
        query['performedBy.email'] = { $regex: performedBy, $options: 'i' };
      }

      if (target) {
        query['target.email'] = { $regex: target, $options: 'i' };
      }

      if (role) {
        // Search for role in both performedBy.role and target.role
        query.$or = [{ 'performedBy.role': role }, { 'target.role': role }];
      }

      // Date range filter
      if (from || to) {
        query.timestamp = {};
        if (from) {
          query.timestamp.$gte = from;
        }
        if (to) {
          query.timestamp.$lte = to;
        }
      }

      const skip = (page - 1) * limit;

      // Execute queries in parallel
      const [logs, total] = await Promise.all([
        Log.find(query).sort({ timestamp: -1 }).skip(skip).limit(limit).lean(),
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
   * Get a single log by ID
   */
  public static async getLogById(id: string): Promise<ILog | null> {
    try {
      const log = await Log.findById(id).lean();
      return log;
    } catch (error) {
      console.error('Failed to get log by ID:', error);
      throw error;
    }
  }

  /**
   * Helper method to create user action logs
   */
  public static async logUserAction(
    actionType: string,
    performedByEmail: string,
    performedByRole: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
    targetEmail: string | null,
    targetRole: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
    targetName: string | null,
    message: string,
    details?: Record<string, any> | string | null
  ): Promise<ILog> {
    return this.createLog({
      actionType,
      performedBy: {
        email: performedByEmail,
        role: performedByRole,
      },
      target: {
        email: targetEmail,
        role: targetRole,
        name: targetName,
      },
      message,
      details,
    });
  }
}
