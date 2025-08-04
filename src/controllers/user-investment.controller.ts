import { Request, Response } from 'express';
import { UserInvestmentService } from '../services/user-investment.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import mongoose from 'mongoose';

export class UserInvestmentController {
  /**
   * Purchase shares in a company (User action)
   */
  static async purchaseShares(req: Request, res: Response): Promise<void> {
    try {
      const { companyId, sharesQuantity } = req.body;

      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const userId = req.userId;

      if (!userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const result = await UserInvestmentService.purchaseShares({
        userId: new mongoose.Types.ObjectId(userId),
        companyId: new mongoose.Types.ObjectId(companyId),
        sharesQuantity,
      });

      res.status(201).json({
        success: true,
        message: result.message,
        data: result.investment,
      });
    } catch (error) {
      console.log(error);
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
   * Get user's investment portfolio
   */
  static async getUserInvestments(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const userId = req.userId;

      if (!userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const { status, companyId, globalPeriodId } = req.query;

      const filter: any = {};
      if (status) filter.status = status as string;
      if (companyId) filter.companyId = companyId as string;
      if (globalPeriodId) filter.globalPeriodId = globalPeriodId as string;

      const result = await UserInvestmentService.getUserInvestments(
        new mongoose.Types.ObjectId(userId),
        filter
      );

      res.status(200).json({
        success: true,
        message: 'Investment portfolio retrieved successfully',
        data: {
          investments: result.investments,
          summary: result.summary,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get specific investment details
   */
  static async getInvestmentById(req: Request, res: Response): Promise<void> {
    try {
      const { investmentId } = req.params;
      const userId = req.user?._id; // Optional: for user-specific access

      const investment = await UserInvestmentService.getInvestmentById(investmentId, userId);

      res.status(200).json({
        success: true,
        message: 'Investment details retrieved successfully',
        data: investment,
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

  /**
   * Get current investment opportunities
   */
  static async getInvestmentOpportunities(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?._id; // Optional: to show if user already invested

      const result = await UserInvestmentService.getInvestmentOpportunities(userId);

      if (!result.globalPeriod) {
        res.status(200).json({
          success: true,
          message: 'No active investment period',
          data: {
            globalPeriod: null,
            opportunities: [],
            isInvestmentWindowOpen: false,
          },
        });
        return;
      }

      const now = new Date();
      const isInvestmentWindowOpen =
        now >= result.globalPeriod.investmentStartDate &&
        now <= result.globalPeriod.investmentEndDate;

      res.status(200).json({
        success: true,
        message: 'Investment opportunities retrieved successfully',
        data: {
          globalPeriod: result.globalPeriod,
          opportunities: result.opportunities,
          isInvestmentWindowOpen,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Calculate potential returns for investment
   */
  static async calculatePotentialReturns(req: Request, res: Response): Promise<void> {
    try {
      const { companyId, sharesQuantity } = req.query;

      if (!companyId || !sharesQuantity) {
        res.status(400).json({
          success: false,
          message: 'Company ID and shares quantity are required',
        });
        return;
      }

      const result = await UserInvestmentService.calculatePotentialReturns(
        companyId as string,
        parseInt(sharesQuantity as string)
      );

      res.status(200).json({
        success: true,
        message: 'Potential returns calculated successfully',
        data: result,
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
   * Get user's investment summary statistics
   */
  static async getUserInvestmentSummary(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const userId = req.userId;

      if (!userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const result = await UserInvestmentService.getUserInvestments(
        new mongoose.Types.ObjectId(userId)
      );

      res.status(200).json({
        success: true,
        message: 'Investment summary retrieved successfully',
        data: result.summary,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
}
