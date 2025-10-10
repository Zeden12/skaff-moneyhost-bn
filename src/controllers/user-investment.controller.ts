import { Request, Response } from 'express';
import { InvestmentService } from '../services/investment.service';
import { UserInvestmentService } from '../services/user-investment.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import mongoose from 'mongoose';

export class UserInvestmentController {
  /**
   * Make an investment in a company with specific duration (User action)
   */
  static async purchaseShares(req: Request, res: Response): Promise<void> {
    try {
      const { companyId, investmentDuration, investmentAmount } = req.body;

      // Validate required fields
      if (!companyId || !investmentDuration || !investmentAmount) {
        res.status(400).json({
          success: false,
          message: 'Missing required fields: companyId, investmentDuration, investmentAmount',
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

      const userId = req.userId;

      if (!userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      // Validate investment duration
      const validDurations = [3, 6, 12, 24];
      if (!validDurations.includes(investmentDuration)) {
        res.status(400).json({
          success: false,
          message: 'Invalid investment duration. Must be 3, 6, 12, or 24 months',
        });
        return;
      }

      const result = await InvestmentService.makeInvestment({
        userId: new mongoose.Types.ObjectId(userId),
        companyId: new mongoose.Types.ObjectId(companyId),
        investmentDuration,
        investmentAmount,
      });

      res.status(201).json({
        success: true,
        message: 'Investment made successfully',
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

      const { status, companyId, globalPeriodId, page, limit } = req.query;

      const filter: any = {};
      if (status) filter.status = status as string;
      if (companyId) filter.companyId = companyId as string;
      if (globalPeriodId) filter.globalPeriodId = globalPeriodId as string;
      if (page) filter.page = parseInt(page as string, 10);
      if (limit) filter.limit = parseInt(limit as string, 10);

      const result = await UserInvestmentService.getUserInvestments(new mongoose.Types.ObjectId(userId), filter);
      res.status(200).json({
        success: true,
        message: 'Investment portfolio retrieved successfully',
        data: result,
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
   * Get investment options and potential returns for a company
   */
  static async calculatePotentialReturns(req: Request, res: Response): Promise<void> {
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

      // Calculate potential returns for different investment amounts
      const potentialReturns = result.investmentOptions.map((option) => {
        const exampleAmounts = [1000, 5000, 10000, 25000, 50000];
        const returns = exampleAmounts
          .map((amount) => {
            if (
              amount < option.minInvestment ||
              (option.maxInvestment && amount > option.maxInvestment)
            ) {
              return null;
            }
            const annualReturn = (amount * option.interestRate) / 100;
            const timeInYears = option.duration / 12;
            const totalReturn = amount + annualReturn * timeInYears;
            return {
              investmentAmount: amount,
              expectedReturn: totalReturn,
              profit: totalReturn - amount,
            };
          })
          .filter(Boolean);

        return {
          duration: option.duration,
          interestRate: option.interestRate,
          minInvestment: option.minInvestment,
          maxInvestment: option.maxInvestment,
          potentialReturns: returns,
        };
      });

      res.status(200).json({
        success: true,
        message: 'Potential returns calculated successfully',
        data: {
          company: result.company,
          sharePrice: result.investmentRound?.sharePrice,
          investmentOptions: potentialReturns,
        },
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

      const result = await UserInvestmentService.getUserInvestments(new mongoose.Types.ObjectId(userId));

      res.status(200).json({
        success: true,
        message: 'Investment summary retrieved successfully',
        data: {
          totalInvested: result.summary.totalInvested,
          totalInterestPaid: result.summary.totalInterestPaid,
          activeInvestments: result.summary.activeInvestments,
          completedInvestments: result.summary.completedInvestments,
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
   * Request capital withdrawal for an investment (User action)
   */
  static async requestCapitalWithdrawal(req: Request, res: Response): Promise<void> {
    try {
      const { investmentId } = req.params;

      if (!req.user || !req.userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      if (!investmentId) {
        res.status(400).json({
          success: false,
          message: 'Investment ID is required',
        });
        return;
      }

      const userId = new mongoose.Types.ObjectId(req.userId);
      const investmentObjectId = new mongoose.Types.ObjectId(investmentId);

      const investment = await InvestmentService.requestCapitalWithdrawal(
        userId,
        investmentObjectId
      );

      res.status(200).json({
        success: true,
        message: 'Capital withdrawal request submitted successfully. Awaiting admin approval.',
        data: investment,
      });
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
        return;
      }

      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get user's investment details with payout history
   */
  static async getInvestmentDetails(req: Request, res: Response): Promise<void> {
    try {
      const { investmentId } = req.params;

      if (!req.user || !req.userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      if (!investmentId) {
        res.status(400).json({
          success: false,
          message: 'Investment ID is required',
        });
        return;
      }

      const investment = await UserInvestmentService.getInvestmentById(
        investmentId, 
        new mongoose.Types.ObjectId(req.userId)
      );

      if (!investment) {
        res.status(404).json({
          success: false,
          message: 'Investment not found',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Investment details retrieved successfully',
        data: {
          investment,
          payoutHistory: investment.payoutHistory,
          totalInterestPaid: investment.totalInterestPaid,
          pendingInterest: investment.pendingInterest,
          nextPayoutDate: investment.nextMaturityDate,
          daysUntilNextPayout: investment.daysUntilNextPayout,
          capitalWithdrawalStatus: investment.capitalWithdrawalStatus,
        },
      });
    } catch (error) {
      if (error instanceof NotFoundError) {
        res.status(404).json({
          success: false,
          message: error.message,
        });
        return;
      }

      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
}
