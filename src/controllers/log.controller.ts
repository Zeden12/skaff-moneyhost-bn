import { Request, Response } from 'express';
import LogService, { LogQueryParams } from '../services/log.service';

export default class LogController {
  /**
   * Get logs with filtering and pagination
   * GET /logs
   */
  public static async getLogs(req: Request, res: Response): Promise<void> {
    try {
      const { actionType, performedBy, target, role, from, to, page = 1, limit = 50 } = req.query;

      const queryParams: LogQueryParams = {
        actionType: actionType as string,
        performedBy: performedBy as string,
        target: target as string,
        role: role as 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
        from: from ? new Date(from as string) : undefined,
        to: to ? new Date(to as string) : undefined,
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
   * Get a single log by ID
   * GET /logs/:id
   */
  public static async getLogById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Log ID is required',
        });
        return;
      }

      const log = await LogService.getLogById(id);

      if (!log) {
        res.status(404).json({
          success: false,
          error: 'Log not found',
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: log,
        message: 'Log retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting log by ID:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve log',
      });
    }
  }
}
