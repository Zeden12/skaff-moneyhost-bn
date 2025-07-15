import { Request, Response } from 'express';
import LogService, { LogQueryParams } from '../services/log.service';

export default class LogController {
  /**
   * Get logs with filtering and pagination
   */
  public static async getLogs(req: Request, res: Response): Promise<void> {
    try {
      const {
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
      } = req.query;

      const queryParams: LogQueryParams = {
        entity: entity as string,
        level: level as string,
        userId: userId as string,
        adminId: adminId as string,
        agentId: agentId as string,
        action: action as string,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        page: parseInt(page as string) || 1,
        limit: Math.min(parseInt(limit as string) || 50, 100), // Max 100 per page
      };

      const result = await LogService.getLogs(queryParams);

      res.status(200).json({
        success: true,
        data: result,
        message: 'Logs retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting logs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve logs',
      });
    }
  }

  /**
   * Get logs for a specific entity
   */
  public static async getLogsByEntity(req: Request, res: Response): Promise<void> {
    try {
      const { entityId } = req.params;
      const { entity } = req.query;

      if (!entityId) {
        res.status(400).json({
          success: false,
          error: 'Entity ID is required',
        });
        return;
      }

      const logs = await LogService.getLogsByEntityId(entityId, entity as string);

      res.status(200).json({
        success: true,
        data: logs,
        message: 'Entity logs retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting entity logs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve entity logs',
      });
    }
  }

  /**
   * Get admin dashboard logs - only successful actions
   */
  public static async getAdminDashboardLogs(req: Request, res: Response): Promise<void> {
    try {
      const { page = 1, limit = 50, startDate, endDate, entity, action } = req.query;

      const params = {
        page: parseInt(page as string) || 1,
        limit: Math.min(parseInt(limit as string) || 50, 100),
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        entity: entity as string,
        action: action as string,
      };

      const result = await LogService.getAdminDashboardLogs(params);

      res.status(200).json({
        success: true,
        data: result,
        message: 'Admin dashboard logs retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting admin dashboard logs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve admin dashboard logs',
      });
    }
  }

  /**
   * Get admin activity summary
   */
  public static async getAdminActivitySummary(req: Request, res: Response): Promise<void> {
    try {
      const { days = 7 } = req.query;

      const summary = await LogService.getAdminActivitySummary(parseInt(days as string) || 7);

      res.status(200).json({
        success: true,
        data: summary,
        message: 'Admin activity summary retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting admin activity summary:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve admin activity summary',
      });
    }
  }

  /**
   * Get critical logs for admin dashboard
   */
  public static async getCriticalLogs(req: Request, res: Response): Promise<void> {
    try {
      const { limit = 20 } = req.query;

      const logs = await LogService.getCriticalLogs(parseInt(limit as string) || 20);

      res.status(200).json({
        success: true,
        data: logs,
        message: 'Critical logs retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting critical logs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve critical logs',
      });
    }
  }

  /**
   * Get activity summary for admin dashboard
   */
  public static async getActivitySummary(req: Request, res: Response): Promise<void> {
    try {
      const { days = 7 } = req.query;

      const summary = await LogService.getActivitySummary(parseInt(days as string) || 7);

      res.status(200).json({
        success: true,
        data: summary,
        message: 'Activity summary retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting activity summary:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve activity summary',
      });
    }
  }

  /**
   * Get deposit logs
   */
  public static async getDepositLogs(req: Request, res: Response): Promise<void> {
    try {
      const { page = 1, limit = 50, userId, agentId, startDate, endDate } = req.query;

      const queryParams: LogQueryParams = {
        entity: 'deposit',
        userId: userId as string,
        agentId: agentId as string,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        page: parseInt(page as string) || 1,
        limit: Math.min(parseInt(limit as string) || 50, 100),
      };

      const result = await LogService.getLogs(queryParams);

      res.status(200).json({
        success: true,
        data: result,
        message: 'Deposit logs retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting deposit logs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve deposit logs',
      });
    }
  }

  /**
   * Get withdrawal logs
   */
  public static async getWithdrawalLogs(req: Request, res: Response): Promise<void> {
    try {
      const { page = 1, limit = 50, userId, agentId, startDate, endDate } = req.query;

      const queryParams: LogQueryParams = {
        entity: 'withdrawal',
        userId: userId as string,
        agentId: agentId as string,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        page: parseInt(page as string) || 1,
        limit: Math.min(parseInt(limit as string) || 50, 100),
      };

      const result = await LogService.getLogs(queryParams);

      res.status(200).json({
        success: true,
        data: result,
        message: 'Withdrawal logs retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting withdrawal logs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve withdrawal logs',
      });
    }
  }
}
