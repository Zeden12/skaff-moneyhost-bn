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
   * Admin: Process payout for specific investment
   */
  static async processInvestmentPayout(req: Request, res: Response): Promise<void> {
    try {
      const { investmentId } = req.params;

      if (!investmentId) {
        res.status(400).json({
          success: false,
          message: 'Investment ID is required',
        });
        return;
      }

      const result = await WalletService.processInvestmentPayout(
        new mongoose.Types.ObjectId(investmentId)
      );

      res.status(200).json({
        success: true,
        message: 'Investment payout processed successfully',
        data: {
          investmentId,
          payoutAmount: result.investment.expectedReturn,
          paidOutAt: result.investment.paidOutAt,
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
   * Admin: Process all matured investments
   */
  static async processMaturedInvestments(req: Request, res: Response): Promise<void> {
    try {
      const result = await WalletService.processMaturedInvestments();

      res.status(200).json({
        success: true,
        message: 'Matured investments processed',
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
   * Admin: Get matured investments for a company (before payout)
   */
  static async getCompanyMaturedInvestments(req: Request, res: Response): Promise<void> {
    try {
      const { companyId } = req.params;

      if (!companyId) {
        res.status(400).json({
          success: false,
          message: 'Company ID is required',
        });
        return;
      }

      const maturedData = await WalletService.getCompanyMaturedInvestments(
        new mongoose.Types.ObjectId(companyId)
      );

      res.status(200).json({
        success: true,
        message: 'Company matured investments retrieved successfully',
        data: maturedData,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Admin: Process all matured investments for a specific company
   */
  static async processCompanyPayouts(req: Request, res: Response): Promise<void> {
    try {
      const { companyId } = req.params;

      if (!companyId) {
        res.status(400).json({
          success: false,
          message: 'Company ID is required',
        });
        return;
      }

      // First check if there are matured investments and if company can afford them
      const maturedData = await WalletService.getCompanyMaturedInvestments(
        new mongoose.Types.ObjectId(companyId)
      );

      if (maturedData.maturedInvestments.length === 0) {
        res.status(200).json({
          success: true,
          message: 'No matured investments found for this company',
          data: {
            processedCount: 0,
            failedCount: 0,
            totalPaidOut: 0,
            failures: [],
          },
        });
        return;
      }

      if (!maturedData.canAffordPayouts) {
        res.status(400).json({
          success: false,
          message: `Company has insufficient funds for payouts. Required: $${maturedData.totalPayoutAmount}, Available: $${maturedData.companyBalance}`,
          data: {
            companyBalance: maturedData.companyBalance,
            requiredAmount: maturedData.totalPayoutAmount,
            maturedInvestmentsCount: maturedData.maturedInvestments.length,
          },
        });
        return;
      }

      // Process the payouts
      const result = await WalletService.processCompanyMaturedInvestments(
        new mongoose.Types.ObjectId(companyId)
      );

      res.status(200).json({
        success: true,
        message: `Successfully processed ${result.processedCount} payouts for company`,
        data: result,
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

      console.error('Process company payouts error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
}
