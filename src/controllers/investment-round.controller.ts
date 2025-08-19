import { Request, Response } from 'express';
import { InvestmentService } from '../services/investment.service';
import { InvestmentRoundService } from '../services/investment-round.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import { ForbiddenError } from '../errors/forbidden.error';
import mongoose from 'mongoose';

export class InvestmentRoundController {
  /**
   * Create a new investment round with multiple duration options (Admin only)
   */
  static async createInvestmentRound(req: Request, res: Response): Promise<void> {
    try {
      const { companyId, title, description, sharePrice, totalShares, investmentOptions } =
        req.body;

      // Validate required fields
      if (!companyId || !title || !sharePrice || !totalShares || !investmentOptions) {
        res.status(400).json({
          success: false,
          message:
            'Missing required fields: companyId, title, sharePrice, totalShares, investmentOptions',
        });
        return;
      }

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

      // Validate investment options
      if (!Array.isArray(investmentOptions) || investmentOptions.length === 0) {
        res.status(400).json({
          success: false,
          message: 'At least one investment option must be provided',
        });
        return;
      }

      // Validate each investment option
      const validDurations = [3, 6, 12, 24];
      for (const option of investmentOptions) {
        if (!validDurations.includes(option.duration)) {
          res.status(400).json({
            success: false,
            message: `Invalid investment duration: ${option.duration}. Must be 3, 6, 12, or 24 months`,
          });
          return;
        }
        if (!option.interestRate || option.interestRate < 0 || option.interestRate > 100) {
          res.status(400).json({
            success: false,
            message: 'Interest rate must be between 0 and 100',
          });
          return;
        }
        if (!option.minInvestment || option.minInvestment < 1) {
          res.status(400).json({
            success: false,
            message: 'Minimum investment must be at least 1',
          });
          return;
        }
      }

      const investmentRound = await InvestmentService.createInvestmentRound({
        companyId: new mongoose.Types.ObjectId(companyId),
        title,
        description,
        sharePrice,
        totalShares,
        investmentOptions,
        createdBy: new mongoose.Types.ObjectId(createdBy),
      });

      res.status(201).json({
        success: true,
        message: 'Investment round created successfully',
        data: investmentRound,
      });
    } catch (error) {
      console.log(error);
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
   * Update an existing investment round (Admin only)
   */
  static async updateInvestmentRound(req: Request, res: Response): Promise<void> {
    try {
      const { roundId } = req.params;
      const updates = req.body;

      const updatedRound = await InvestmentService.updateInvestmentRound(roundId, updates);

      res.status(200).json({
        success: true,
        message: 'Investment round updated successfully',
        data: updatedRound,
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
   * Get all investment rounds with optional filtering
   */
  static async getInvestmentRounds(req: Request, res: Response): Promise<void> {
    try {
      const rounds = await InvestmentService.getAvailableInvestmentRounds();

      res.status(200).json({
        success: true,
        message: 'Investment rounds retrieved successfully',
        data: rounds,
        count: rounds.length,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get a specific investment round by ID
   */
  static async getInvestmentRoundById(req: Request, res: Response): Promise<void> {
    try {
      const { roundId } = req.params;

      const round = await InvestmentService.getInvestmentRoundById(roundId);

      res.status(200).json({
        success: true,
        message: 'Investment round retrieved successfully',
        data: round,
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
   * Get current active investment round for a company
   */
  static async getActiveInvestmentRound(req: Request, res: Response): Promise<void> {
    try {
      const { companyId } = req.query;

      if (!companyId) {
        res.status(400).json({
          success: false,
          message: 'Company ID is required',
        });
        return;
      }

      const result = await InvestmentService.getCompanyInvestmentOptions(companyId as string);

      res.status(200).json({
        success: true,
        message: 'Active investment round retrieved successfully',
        data: result,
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
   * Delete an investment round (Admin only)
   */
  static async deleteInvestmentRound(req: Request, res: Response): Promise<void> {
    try {
      const { roundId } = req.params;

      await InvestmentService.deleteInvestmentRound(roundId);

      res.status(200).json({
        success: true,
        message: 'Investment round deleted successfully',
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
   * Get investment round statistics
   */
  static async getInvestmentRoundStats(req: Request, res: Response): Promise<void> {
    try {
      const { roundId } = req.params;

      const stats = await InvestmentService.getInvestmentRoundStats(roundId);

      res.status(200).json({
        success: true,
        message: 'Investment round statistics retrieved successfully',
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

  /**
   * Update investment round statuses (Automated/Manual trigger)
   */
  static async updateInvestmentRoundStatuses(req: Request, res: Response): Promise<void> {
    try {
      // Note: This functionality would need to be implemented in InvestmentService
      // For now, we'll return a placeholder response
      res.status(200).json({
        success: true,
        message: 'Investment round statuses update functionality not yet implemented',
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get all investment rounds for a specific company
   */
  static async getCompanyInvestmentRounds(req: Request, res: Response): Promise<void> {
    try {
      const { companyId } = req.params;
      const { status } = req.query;

      const rounds = await InvestmentService.getCompanyInvestmentRounds(
        companyId,
        status as string
      );

      res.status(200).json({
        success: true,
        message: 'Company investment rounds retrieved successfully',
        data: rounds,
        count: rounds.length,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Update share price for an investment round (Admin only)
   */
  static async updateSharePrice(req: Request, res: Response): Promise<void> {
    try {
      const { roundId } = req.params;
      const { sharePrice, reason } = req.body;

      if (!sharePrice) {
        res.status(400).json({
          success: false,
          message: 'Share price is required',
        });
        return;
      }

      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const updatedBy = req.userId;

      if (!updatedBy) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      if (typeof sharePrice !== 'number' || sharePrice <= 0) {
        res.status(400).json({
          success: false,
          message: 'Share price must be a positive number',
        });
        return;
      }

      const updatedRound = await InvestmentRoundService.updateSharePrice(roundId, sharePrice, {
        reason,
        updatedBy: new mongoose.Types.ObjectId(updatedBy),
      });

      res.status(200).json({
        success: true,
        message: 'Share price updated successfully',
        data: {
          roundId: updatedRound._id,
          companyId: updatedRound.companyId,
          newSharePrice: updatedRound.sharePrice,
          totalShares: updatedRound.totalShares,
          availableShares: updatedRound.availableShares,
          soldShares: updatedRound.soldShares,
          updatedAt: updatedRound.updatedAt,
        },
      });
    } catch (error) {
      console.log('Update share price error:', error);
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
   * Get company investment statistics
   */
  static async getCompanyInvestmentStats(req: Request, res: Response): Promise<void> {
    try {
      const { companyId } = req.params;

      const stats = await InvestmentService.getCompanyInvestmentStats(companyId);

      res.status(200).json({
        success: true,
        message: 'Company investment statistics retrieved successfully',
        data: stats,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
}
