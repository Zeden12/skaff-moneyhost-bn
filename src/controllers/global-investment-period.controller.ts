import { Request, Response } from 'express';
import { GlobalInvestmentPeriodService } from '../services/global-investment-period.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import { ForbiddenError } from '../errors/forbidden.error';
import mongoose from 'mongoose';

export class GlobalInvestmentPeriodController {
  /**
   * Create a new global investment period (Admin only)
   */
  static async createGlobalPeriod(req: Request, res: Response): Promise<void> {
    try {
      const { title, description, investmentStartDate, investmentEndDate } = req.body;

      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const createdBy = req.userId;

      if (!createdBy) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const globalPeriod = await GlobalInvestmentPeriodService.createGlobalPeriod({
        title,
        description,
        investmentStartDate: new Date(investmentStartDate),
        investmentEndDate: new Date(investmentEndDate),
        createdBy: new mongoose.Types.ObjectId(createdBy),
      });

      res.status(201).json({
        success: true,
        message: 'Global investment period created successfully',
        data: globalPeriod,
      });
    } catch (error) {
      if (error instanceof ValidationError) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error',
        });
      }
    }
  }

  /**
   * Get all global investment periods (Admin only)
   */
  static async getGlobalPeriods(req: Request, res: Response): Promise<void> {
    try {
      const { status, isActive } = req.query;

      const filter: any = {};
      if (status) filter.status = status as string;
      if (isActive !== undefined) filter.isActive = isActive === 'true';

      const periods = await GlobalInvestmentPeriodService.getGlobalPeriods(filter);

      res.status(200).json({
        success: true,
        message: 'Global investment periods retrieved successfully',
        data: periods,
        count: periods.length,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get current active global period
   */
  static async getActivePeriod(req: Request, res: Response): Promise<void> {
    try {
      const period = await GlobalInvestmentPeriodService.getActivePeriod();

      if (!period) {
        res.status(404).json({
          success: false,
          message: 'No active global investment period found',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Active global investment period retrieved successfully',
        data: period,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Activate a global investment period (Admin only)
   */
  static async activateGlobalPeriod(req: Request, res: Response): Promise<void> {
    try {
      const { periodId } = req.params;

      const period = await GlobalInvestmentPeriodService.activateGlobalPeriod(periodId);

      res.status(200).json({
        success: true,
        message: 'Global investment period activated successfully',
        data: period,
      });
    } catch (error) {
      if (error instanceof ValidationError) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
      } else if (error instanceof NotFoundError) {
        res.status(404).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error',
        });
      }
    }
  }

  /**
   * Get specific global investment period by ID
   */
  static async getGlobalPeriodById(req: Request, res: Response): Promise<void> {
    try {
      const { periodId } = req.params;
      
      const period = await GlobalInvestmentPeriodService.getGlobalPeriodById(periodId);

      if (!period) {
        res.status(404).json({
          success: false,
          message: 'Global investment period not found',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Global investment period retrieved successfully',
        data: period,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Update a global investment period (Admin only)
   */
  static async updateGlobalPeriod(req: Request, res: Response): Promise<void> {
    try {
      const { periodId } = req.params;
      const updates = req.body;

      // Convert date strings to Date objects if present
      if (updates.investmentStartDate) {
        updates.investmentStartDate = new Date(updates.investmentStartDate);
      }
      if (updates.investmentEndDate) {
        updates.investmentEndDate = new Date(updates.investmentEndDate);
      }

      const updatedPeriod = await GlobalInvestmentPeriodService.updateGlobalPeriod(
        periodId,
        updates
      );

      res.status(200).json({
        success: true,
        message: 'Global investment period updated successfully',
        data: updatedPeriod,
      });
    } catch (error) {
      if (error instanceof ValidationError) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
      } else if (error instanceof NotFoundError) {
        res.status(404).json({
          success: false,
          message: error.message,
        });
      } else if (error instanceof ForbiddenError) {
        res.status(403).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error',
        });
      }
    }
  }

  /**
   * Delete a global investment period (Admin only)
   */
  static async deleteGlobalPeriod(req: Request, res: Response): Promise<void> {
    try {
      const { periodId } = req.params;

      await GlobalInvestmentPeriodService.deleteGlobalPeriod(periodId);

      res.status(200).json({
        success: true,
        message: 'Global investment period deleted successfully',
      });
    } catch (error) {
      if (error instanceof NotFoundError) {
        res.status(404).json({
          success: false,
          message: error.message,
        });
      } else if (error instanceof ForbiddenError) {
        res.status(403).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error',
        });
      }
    }
  }

  /**
   * Update global period statuses (Automated/Manual trigger)
   */
  static async updateGlobalPeriodStatuses(req: Request, res: Response): Promise<void> {
    try {
      await GlobalInvestmentPeriodService.updateGlobalPeriodStatuses();

      res.status(200).json({
        success: true,
        message: 'Global investment period statuses updated successfully',
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get global period statistics (Admin only)
   */
  static async getGlobalPeriodStats(req: Request, res: Response): Promise<void> {
    try {
      // Get stats for the currently active period
      const stats = await GlobalInvestmentPeriodService.getActiveGlobalPeriodStats();

      res.status(200).json({
        success: true,
        message: 'Global investment period statistics retrieved successfully',
        data: stats,
      });
    } catch (error) {
      if (error instanceof NotFoundError) {
        res.status(404).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error',
        });
      }
    }
  }
}
