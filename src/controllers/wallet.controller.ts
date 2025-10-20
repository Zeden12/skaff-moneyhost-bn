import { Request, Response } from 'express';
import { WalletService } from '../services/wallet.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import mongoose from 'mongoose';

export class WalletController {
  /**
   * Get user's wallet information
   */
  static async getWalletInfo(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || !req.userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const walletInfo = await WalletService.getWalletInfo(
        'user',
        new mongoose.Types.ObjectId(req.userId)
      );

      res.status(200).json({
        success: true,
        message: 'Wallet information retrieved successfully',
        data: walletInfo,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get wallet transaction history
   */
  static async getWalletTransactions(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || !req.userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const transactions = await WalletService.getWalletTransactions(
        'user',
        new mongoose.Types.ObjectId(req.userId),
        page,
        limit
      );

      res.status(200).json({
        success: true,
        message: 'Transaction history retrieved successfully',
        data: transactions,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Admin: Add funds to user wallet
   */
  static async addFundsToUser(req: Request, res: Response): Promise<void> {
    try {
      const { userId, amount } = req.body;

      if (!userId || !amount || amount <= 0) {
        res.status(400).json({
          success: false,
          message: 'Valid userId and positive amount are required',
        });
        return;
      }

      const wallet = await WalletService.addFunds(
        'user',
        new mongoose.Types.ObjectId(userId),
        amount
      );

      res.status(200).json({
        success: true,
        message: 'Funds added successfully',
        data: {
          userId,
          newBalance: wallet.balance,
          amountAdded: amount,
        },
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
   * Admin: Add funds to company wallet
   */
  static async addFundsToCompany(req: Request, res: Response): Promise<void> {
    try {
      const { companyId, amount } = req.body;

      if (!companyId || !amount || amount <= 0) {
        res.status(400).json({
          success: false,
          message: 'Valid companyId and positive amount are required',
        });
        return;
      }

      const wallet = await WalletService.addFunds(
        'company',
        new mongoose.Types.ObjectId(companyId),
        amount
      );

      res.status(200).json({
        success: true,
        message: 'Funds added to company successfully',
        data: {
          companyId,
          newBalance: wallet.balance,
          amountAdded: amount,
        },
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
   * Admin: Lock/unlock wallet
   */
  static async setWalletLockStatus(req: Request, res: Response): Promise<void> {
    try {
      const { ownerType, ownerId, locked } = req.body;

      if (!ownerType || !ownerId || typeof locked !== 'boolean') {
        res.status(400).json({
          success: false,
          message: 'ownerType, ownerId, and locked status are required',
        });
        return;
      }

      if (!['user', 'company'].includes(ownerType)) {
        res.status(400).json({
          success: false,
          message: 'ownerType must be either user or company',
        });
        return;
      }

      const wallet = await WalletService.setWalletLockStatus(
        ownerType,
        new mongoose.Types.ObjectId(ownerId),
        locked
      );

      res.status(200).json({
        success: true,
        message: `Wallet ${locked ? 'locked' : 'unlocked'} successfully`,
        data: {
          ownerType,
          ownerId,
          locked: wallet.locked,
          balance: wallet.balance,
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
   * Admin: Get company wallet info
   */
  static async getCompanyWalletInfo(req: Request, res: Response): Promise<void> {
    try {
      const { companyId } = req.params;

      if (!companyId) {
        res.status(400).json({
          success: false,
          message: 'Company ID is required',
        });
        return;
      }

      const walletInfo = await WalletService.getWalletInfo(
        'company',
        new mongoose.Types.ObjectId(companyId)
      );

      res.status(200).json({
        success: true,
        message: 'Company wallet information retrieved successfully',
        data: walletInfo,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get company wallet transaction history
   */
  static async getCompanyWalletTransactions(req: Request, res: Response): Promise<void> {
    try {
      const { companyId } = req.params;
      const { type } = req.query;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      if (!companyId) {
        res.status(400).json({
          success: false,
          message: 'Company ID is required',
        });
        return;
      }

      // Validate type if provided
      if (type && !['deposit', 'withdraw', 'save'].includes(type as string)) {
        res.status(400).json({
          success: false,
          message: 'Invalid transaction type. Must be one of: deposit, withdraw, save',
        });
        return;
      }

      const transactions = await WalletService.getCompanyWalletTransactions(
        new mongoose.Types.ObjectId(companyId),
        type as 'deposit' | 'withdraw' | 'save' | undefined,
        page,
        limit
      );

      res.status(200).json({
        success: true,
        message: 'Company wallet transactions retrieved successfully',
        data: transactions,
      });
    } catch (error) {
      console.error('Error getting company wallet transactions:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get authenticated company's wallet transactions
   */
  static async getMyCompanyWalletTransactions(req: Request, res: Response): Promise<void> {
    try {
      if (!req.company || !req.company._id) {
        res.status(401).json({
          success: false,
          message: 'Company authentication required',
        });
        return;
      }

      const { type } = req.query;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      // Validate type if provided
      if (type && !['deposit', 'withdraw', 'save'].includes(type as string)) {
        res.status(400).json({
          success: false,
          message: 'Invalid transaction type. Must be one of: deposit, withdraw, save',
        });
        return;
      }

      const transactions = await WalletService.getCompanyWalletTransactions(
        req.company._id as mongoose.Types.ObjectId,
        type as 'deposit' | 'withdraw' | 'save' | undefined,
        page,
        limit
      );

      res.status(200).json({
        success: true,
        message: 'Company wallet transactions retrieved successfully',
        data: transactions,
      });
    } catch (error) {
      console.error('Error getting my company wallet transactions:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Process interest payout for a specific investment (Admin)
   */
  static async processInterestPayout(req: Request, res: Response): Promise<void> {
    try {
      const { investmentId } = req.params;

      if (!investmentId) {
        res.status(400).json({
          success: false,
          message: 'Investment ID is required',
        });
        return;
      }

      const result = await WalletService.processInterestPayout(
        new mongoose.Types.ObjectId(investmentId)
      );

      res.status(200).json({
        success: true,
        message: 'Interest payout processed successfully',
        data: {
          interestPaid: result.interestPaid,
          nextPayoutDate: result.investment.nextMaturityDate,
          userBalance: result.userWallet.balance,
          companyBalance: result.companyWallet.balance,
        },
      });
    } catch (error) {
      if (error instanceof ValidationError) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
        return;
      }

      if (error instanceof NotFoundError) {
        res.status(404).json({
          success: false,
          message: error.message,
        });
        return;
      }

      console.error('Process interest payout error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Process capital withdrawal for an investment (Admin)
   */
  static async processCapitalWithdrawal(req: Request, res: Response): Promise<void> {
    try {
      const { investmentId } = req.params;

      if (!investmentId) {
        res.status(400).json({
          success: false,
          message: 'Investment ID is required',
        });
        return;
      }

      const result = await WalletService.processCapitalWithdrawal(
        new mongoose.Types.ObjectId(investmentId)
      );

      res.status(200).json({
        success: true,
        message: 'Capital withdrawal processed successfully',
        data: {
          capitalReturned: result.investment.totalInvested,
          userBalance: result.userWallet.balance,
          companyBalance: result.companyWallet.balance,
          investment: result.investment,
        },
      });
    } catch (error) {
      if (error instanceof ValidationError) {
        res.status(400).json({
          success: false,
          message: error.message,
        });
        return;
      }

      if (error instanceof NotFoundError) {
        res.status(404).json({
          success: false,
          message: error.message,
        });
        return;
      }

      console.error('Process capital withdrawal error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Process all matured interest payouts (Batch Admin Operation)
   */
  static async processAllMaturedInterestPayouts(req: Request, res: Response): Promise<void> {
    try {
      const result = await WalletService.processAllMaturedInterestPayouts();

      res.status(200).json({
        success: true,
        message: `Batch processing completed. ${result.successfulPayouts} successful, ${result.failedPayouts.length} failed.`,
        data: result,
      });
    } catch (error) {
      console.error('Batch interest payout error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get investments ready for interest payout (Admin Dashboard)
   */
  static async getInvestmentsReadyForPayout(req: Request, res: Response): Promise<void> {
    try {
      const { companyId } = req.query;

      const companyObjectId = companyId ? new mongoose.Types.ObjectId(companyId as string) : undefined;
      
      const investments = await WalletService.findInvestmentsReadyForInterestPayout();

      // Filter by company if specified
      const filteredInvestments = companyObjectId 
        ? investments.filter(inv => inv.companyId.equals(companyObjectId))
        : investments;

      const totalInterestDue = filteredInvestments.reduce((sum, inv) => {
        return sum + inv.nextInterestAmount;
      }, 0);

      res.status(200).json({
        success: true,
        message: 'Investments ready for payout retrieved successfully',
        data: {
          investments: filteredInvestments,
          count: filteredInvestments.length,
          totalInterestDue,
        },
      });
    } catch (error) {
      console.error('Get investments ready for payout error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get logged-in wallet overview for user or company
   */
  static async getWalletOverview(req: Request, res: Response): Promise<void> {
    try {
      const ownerType: 'user' | 'company' = req.companyId ? 'company' : 'user';
      const ownerIdStr = req.companyId || req.userId;
      if (!ownerIdStr) {
        res.status(401).json({ success: false, message: 'Authentication required' });
        return;
      }
      const overview = await WalletService.getWalletOverview(
        ownerType,
        new mongoose.Types.ObjectId(ownerIdStr)
      );
      res.status(200).json({ success: true, message: 'Wallet overview retrieved', data: overview });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  }

  /**
   * Get user dashboard statistics
   */
  static async getUserDashboardStats(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || !req.userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const stats = await WalletService.getUserDashboardStats(
        new mongoose.Types.ObjectId(req.userId)
      );

      res.status(200).json({
        success: true,
        message: 'Dashboard statistics retrieved successfully',
        data: stats,
      });
    } catch (error) {
      console.error('Get dashboard stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get user shares statistics
   */
  static async getUserSharesStats(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || !req.userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const stats = await WalletService.getUserSharesStats(
        new mongoose.Types.ObjectId(req.userId)
      );

      res.status(200).json({
        success: true,
        message: 'Shares statistics retrieved successfully',
        data: stats,
      });
    } catch (error) {
      console.error('Get shares stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get user recent activity
   */
  static async getUserRecentActivity(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || !req.userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const activities = await WalletService.getUserRecentActivity(
        new mongoose.Types.ObjectId(req.userId)
      );

      res.status(200).json({
        success: true,
        message: 'Recent activity retrieved successfully',
        data: activities,
      });
    } catch (error) {
      console.error('Get recent activity error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get user active investments
   */
  static async getUserActiveInvestments(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || !req.userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const investments = await WalletService.getUserActiveInvestments(
        new mongoose.Types.ObjectId(req.userId)
      );

      res.status(200).json({
        success: true,
        message: 'Active investments retrieved successfully',
        data: investments,
      });
    } catch (error) {
      console.error('Get active investments error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get user upcoming payouts
   */
  static async getUserUpcomingPayouts(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user || !req.userId) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      const payouts = await WalletService.getUserUpcomingPayouts(
        new mongoose.Types.ObjectId(req.userId)
      );

      res.status(200).json({
        success: true,
        message: 'Upcoming payouts retrieved successfully',
        data: payouts,
      });
    } catch (error) {
      console.error('Get upcoming payouts error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
}
