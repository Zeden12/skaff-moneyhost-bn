import { Request, Response } from 'express';
import { InvestmentRoundService } from '../services/investment-round.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import { ForbiddenError } from '../errors/forbidden.error';
import mongoose from 'mongoose';

export class InvestmentRoundController {
  /**
   * Create a new investment round (Admin only)
   */
  static async createInvestmentRound(req: Request, res: Response): Promise<void> {
    try {
      const {
        companyId,
        title,
        description,
        sharePrice,
        interestRate,
        investmentStartDate,
        investmentEndDate,
        totalShares,
      } = req.body;

      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const createdBy = req.user._id;

      const investmentRound = await InvestmentRoundService.createInvestmentRound({
        companyId: new mongoose.Types.ObjectId(companyId),
        title,
        description,
        sharePrice,
        interestRate,
        investmentStartDate: new Date(investmentStartDate),
        investmentEndDate: new Date(investmentEndDate),
        totalShares,
        createdBy,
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

      // Convert date strings to Date objects if present
      if (updates.investmentStartDate) {
        updates.investmentStartDate = new Date(updates.investmentStartDate);
      }
      if (updates.investmentEndDate) {
        updates.investmentEndDate = new Date(updates.investmentEndDate);
      }

      const updatedRound = await InvestmentRoundService.updateInvestmentRound(roundId, updates);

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
      const { companyId, status, includeStats } = req.query;

      const filter: any = {};
      if (companyId) filter.companyId = companyId as string;
      if (status) filter.status = status as string;
      if (includeStats) filter.includeStats = includeStats === 'true';

      const rounds = await InvestmentRoundService.getInvestmentRounds(filter);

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

      const round = await InvestmentRoundService.getInvestmentRoundById(roundId);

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
   * Get current active investment round
   */
  static async getActiveInvestmentRound(req: Request, res: Response): Promise<void> {
    try {
      const { companyId } = req.query;

      const round = await InvestmentRoundService.getActiveInvestmentRound(companyId as string);

      if (!round) {
        res.status(404).json({
          success: false,
          message: companyId
            ? 'No active investment round found for this company'
            : 'No active investment round found',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Active investment round retrieved successfully',
        data: round,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Delete an investment round (Admin only)
   */
  static async deleteInvestmentRound(req: Request, res: Response): Promise<void> {
    try {
      const { roundId } = req.params;

      await InvestmentRoundService.deleteInvestmentRound(roundId);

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

      const stats = await InvestmentRoundService.getInvestmentRoundStats(roundId);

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
      await InvestmentRoundService.updateInvestmentRoundStatus();

      res.status(200).json({
        success: true,
        message: 'Investment round statuses updated successfully',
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

      const rounds = await InvestmentRoundService.getCompanyInvestmentRounds(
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
   * Get company investment statistics
   */
  static async getCompanyInvestmentStats(req: Request, res: Response): Promise<void> {
    try {
      const { companyId } = req.params;

      const stats = await InvestmentRoundService.getCompanyInvestmentStats(companyId);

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
