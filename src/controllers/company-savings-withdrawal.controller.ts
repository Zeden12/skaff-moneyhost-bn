import { Request, Response } from 'express';
import CompanySavingsWithdrawalService from '../services/company-savings-withdrawal.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import LogUtils from '../utils/log.utils';
import User from '../models/user.model';

export default class CompanySavingsWithdrawalController {
  /**
   * Company creates a withdrawal request from savings
   */
  public static async createWithdrawalRequest(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      if (!companyId) {
        res.status(401).json({ success: false, error: 'Company not authenticated' });
        return;
      }

      const { agentUserId, amount, description } = req.body;

      const withdrawalRequest = await CompanySavingsWithdrawalService.createWithdrawalRequest({
        companyId,
        agentUserId,
        amount,
        description,
      });

      // Log withdrawal request creation
      if (req.company) {
        try {
          // Get agent info
          const agent = await User.findById(agentUserId).select('email firstName lastName');
          const agentEmail = agent?.email || 'unknown';

          await LogUtils.logAction(
            'Company Savings Withdrawal Request',
            req.company.email,
            'COMPANY',
            agentEmail,
            'AGENT',
            agent ? `${agent.firstName} ${agent.lastName}` : 'Unknown Agent',
            `Company ${req.company.name} requested withdrawal of $${amount} from savings through agent ${agentEmail}`,
            {
              amount,
              description,
              agentUserId,
              withdrawalId: withdrawalRequest._id,
              createdAt: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log withdrawal request creation:', logError);
        }
      }

      res.status(201).json({
        success: true,
        data: withdrawalRequest,
        message: 'Withdrawal request created successfully',
      });
    } catch (error) {
      console.error('Error in createWithdrawalRequest:', error);

      if (error instanceof ValidationError) {
        res.status(400).json({ success: false, error: error.message });
      } else if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
  }

  /**
   * Admin approves a withdrawal request
   */
  public static async approveWithdrawal(req: Request, res: Response): Promise<void> {
    try {
      const { withdrawalId } = req.params;
      const adminId = req.userId;

      if (!adminId) {
        res.status(401).json({ success: false, error: 'Admin not authenticated' });
        return;
      }

      const withdrawal = await CompanySavingsWithdrawalService.approveWithdrawal({
        withdrawalId,
        adminId,
      });

      // Log withdrawal approval
      if (req.user) {
        try {
          await LogUtils.logAction(
            'Company Savings Withdrawal Approved',
            req.user.email,
            'ADMIN',
            withdrawal.companyId.toString(),
            'COMPANY',
            null,
            `Admin ${req.user.email} approved company savings withdrawal of $${withdrawal.amount}`,
            {
              withdrawalId,
              amount: withdrawal.amount,
              approvedAt: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log withdrawal approval:', logError);
        }
      }

      res.status(200).json({
        success: true,
        data: withdrawal,
        message: 'Withdrawal request approved successfully',
      });
    } catch (error) {
      console.error('Error in approveWithdrawal:', error);

      if (error instanceof ValidationError) {
        res.status(400).json({ success: false, error: error.message });
      } else if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
  }

  /**
   * Process approved withdrawal (move money from savings to company wallet)
   */
  public static async processWithdrawal(req: Request, res: Response): Promise<void> {
    try {
      const { withdrawalId } = req.params;

      const result = await CompanySavingsWithdrawalService.processWithdrawal(withdrawalId);

      // Log withdrawal processing
      if (req.user) {
        try {
          await LogUtils.logAction(
            'Company Savings Withdrawal Processed',
            req.user.email,
            'ADMIN',
            result.withdrawal.companyId.toString(),
            'COMPANY',
            null,
            `Admin ${req.user.email} processed company savings withdrawal of $${result.withdrawal.amount}`,
            {
              withdrawalId,
              amount: result.withdrawal.amount,
              newSavingsBalance: result.newSavingsBalance,
              newWalletBalance: result.newWalletBalance,
              processedAt: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log withdrawal processing:', logError);
        }
      }

      res.status(200).json({
        success: true,
        data: {
          withdrawal: result.withdrawal,
          newSavingsBalance: result.newSavingsBalance,
          newWalletBalance: result.newWalletBalance,
        },
        message: 'Withdrawal processed successfully',
      });
    } catch (error) {
      console.error('Error in processWithdrawal:', error);

      if (error instanceof ValidationError) {
        res.status(400).json({ success: false, error: error.message });
      } else if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
  }

  /**
   * Admin rejects a withdrawal request
   */
  public static async rejectWithdrawal(req: Request, res: Response): Promise<void> {
    try {
      const { withdrawalId } = req.params;
      const adminId = req.userId;
      const { rejectionReason } = req.body;

      if (!adminId) {
        res.status(401).json({ success: false, error: 'Admin not authenticated' });
        return;
      }

      const withdrawal = await CompanySavingsWithdrawalService.rejectWithdrawal({
        withdrawalId,
        adminId,
        rejectionReason,
      });

      // Log withdrawal rejection
      if (req.user) {
        try {
          await LogUtils.logAction(
            'Company Savings Withdrawal Rejected',
            req.user.email,
            'ADMIN',
            withdrawal.companyId.toString(),
            'COMPANY',
            null,
            `Admin ${req.user.email} rejected company savings withdrawal of $${withdrawal.amount}`,
            {
              withdrawalId,
              amount: withdrawal.amount,
              rejectionReason,
              rejectedAt: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log withdrawal rejection:', logError);
        }
      }

      res.status(200).json({
        success: true,
        data: withdrawal,
        message: 'Withdrawal request rejected successfully',
      });
    } catch (error) {
      console.error('Error in rejectWithdrawal:', error);

      if (error instanceof ValidationError) {
        res.status(400).json({ success: false, error: error.message });
      } else if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
  }

  /**
   * Admin gets all withdrawal requests
   */
  public static async getWithdrawalRequests(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const status = req.query.status as string;

      const requests = await CompanySavingsWithdrawalService.getWithdrawalRequests(
        page,
        limit,
        status
      );

      res.status(200).json({
        ...requests,
        message: 'Withdrawal requests retrieved successfully',
      });
    } catch (error) {
      console.error('Error in getWithdrawalRequests:', error);
      res.status(500).json({ success: false, error: 'Internal server error' });
    }
  }

  /**
   * Company gets their own withdrawal requests
   */
  public static async getCompanyWithdrawals(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      if (!companyId) {
        res.status(401).json({ success: false, error: 'Company not authenticated' });
        return;
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const withdrawals = await CompanySavingsWithdrawalService.getCompanyWithdrawals(
        companyId,
        page,
        limit
      );

      res.status(200).json({
        ...withdrawals,
        message: 'Company withdrawals retrieved successfully',
      });
    } catch (error) {
      console.error('Error in getCompanyWithdrawals:', error);
      res.status(500).json({ success: false, error: 'Internal server error' });
    }
  }

  /**
   * Get withdrawal request by ID
   */
  public static async getWithdrawalById(req: Request, res: Response): Promise<void> {
    try {
      const { withdrawalId } = req.params;

      const withdrawal = await CompanySavingsWithdrawalService.getWithdrawalById(withdrawalId);

      res.status(200).json({
        success: true,
        data: withdrawal,
        message: 'Withdrawal request retrieved successfully',
      });
    } catch (error) {
      console.error('Error in getWithdrawalById:', error);

      if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
  }
}
