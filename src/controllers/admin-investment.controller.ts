import { Request, Response } from 'express';
import { InvestmentService } from '../services/investment.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import mongoose from 'mongoose';

export class AdminInvestmentController {
  /**
   * Get all pending capital withdrawal requests (Admin)
   */
  static async getPendingCapitalWithdrawals(req: Request, res: Response): Promise<void> {
    try {
      const pendingWithdrawals = await InvestmentService.getPendingCapitalWithdrawals();

      const totalCapitalRequested = pendingWithdrawals.reduce(
        (sum, investment) => sum + investment.totalInvested,
        0
      );

      res.status(200).json({
        success: true,
        message: 'Pending capital withdrawals retrieved successfully',
        data: {
          withdrawals: pendingWithdrawals,
          count: pendingWithdrawals.length,
          totalCapitalRequested,
        },
      });
    } catch (error) {
      console.error('Get pending capital withdrawals error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get approved capital withdrawals ready for processing (Admin)
   */
  static async getApprovedCapitalWithdrawals(req: Request, res: Response): Promise<void> {
    try {
      const approvedWithdrawals = await InvestmentService.getApprovedCapitalWithdrawals();

      const totalCapitalToProcess = approvedWithdrawals.reduce(
        (sum, investment) => sum + investment.totalInvested,
        0
      );

      res.status(200).json({
        success: true,
        message: 'Approved capital withdrawals retrieved successfully',
        data: {
          withdrawals: approvedWithdrawals,
          count: approvedWithdrawals.length,
          totalCapitalToProcess,
        },
      });
    } catch (error) {
      console.error('Get approved capital withdrawals error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Approve capital withdrawal request (Admin)
   */
  static async approveCapitalWithdrawal(req: Request, res: Response): Promise<void> {
    try {
      const { investmentId } = req.params;

      if (!investmentId) {
        res.status(400).json({
          success: false,
          message: 'Investment ID is required',
        });
        return;
      }

      const investment = await InvestmentService.approveCapitalWithdrawal(
        new mongoose.Types.ObjectId(investmentId)
      );

      res.status(200).json({
        success: true,
        message: 'Capital withdrawal approved successfully',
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

      console.error('Approve capital withdrawal error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Reject capital withdrawal request (Admin)
   */
  static async rejectCapitalWithdrawal(req: Request, res: Response): Promise<void> {
    try {
      const { investmentId } = req.params;
      const { reason } = req.body;

      if (!investmentId) {
        res.status(400).json({
          success: false,
          message: 'Investment ID is required',
        });
        return;
      }

      const investment = await InvestmentService.rejectCapitalWithdrawal(
        new mongoose.Types.ObjectId(investmentId),
        reason
      );

      res.status(200).json({
        success: true,
        message: 'Capital withdrawal rejected successfully',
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

      console.error('Reject capital withdrawal error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get investments ready for interest payout by company (Admin)
   */
  static async getCompanyInvestmentsReadyForPayout(req: Request, res: Response): Promise<void> {
    try {
      const { companyId } = req.params;

      if (!companyId) {
        res.status(400).json({
          success: false,
          message: 'Company ID is required',
        });
        return;
      }

      const investments = await InvestmentService.getInvestmentsReadyForPayout(
        new mongoose.Types.ObjectId(companyId)
      );

      const totalInterestDue = investments.reduce((sum, inv) => {
        return sum + inv.nextInterestAmount;
      }, 0);

      res.status(200).json({
        success: true,
        message: 'Company investments ready for payout retrieved successfully',
        data: {
          investments,
          count: investments.length,
          totalInterestDue,
          companyId,
        },
      });
    } catch (error) {
      console.error('Get company investments ready for payout error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get investment system dashboard statistics (Admin)
   */
  static async getInvestmentDashboardStats(req: Request, res: Response): Promise<void> {
    try {
      // Get pending capital withdrawals
      const pendingWithdrawals = await InvestmentService.getPendingCapitalWithdrawals();
      const approvedWithdrawals = await InvestmentService.getApprovedCapitalWithdrawals();
      
      // Get investments ready for interest payout
      const readyForPayout = await InvestmentService.getInvestmentsReadyForPayout();

      const stats = {
        pendingWithdrawals: {
          count: pendingWithdrawals.length,
          totalAmount: pendingWithdrawals.reduce((sum, inv) => sum + inv.totalInvested, 0),
        },
        approvedWithdrawals: {
          count: approvedWithdrawals.length,
          totalAmount: approvedWithdrawals.reduce((sum, inv) => sum + inv.totalInvested, 0),
        },
        readyForInterestPayout: {
          count: readyForPayout.length,
          totalInterestDue: readyForPayout.reduce((sum, inv) => sum + inv.nextInterestAmount, 0),
        },
      };

      res.status(200).json({
        success: true,
        message: 'Investment dashboard statistics retrieved successfully',
        data: stats,
      });
    } catch (error) {
      console.error('Get investment dashboard stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }

  /**
   * Get detailed investment analytics (Admin)
   */
  static async getInvestmentAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const { startDate, endDate, companyId } = req.query;

      // This would need a more sophisticated analytics service
      // For now, return basic stats
      const stats = {
        message: 'Investment analytics endpoint - implementation pending',
        filters: {
          startDate,
          endDate,
          companyId,
        },
      };

      res.status(200).json({
        success: true,
        message: 'Investment analytics retrieved successfully',
        data: stats,
      });
    } catch (error) {
      console.error('Get investment analytics error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
}
