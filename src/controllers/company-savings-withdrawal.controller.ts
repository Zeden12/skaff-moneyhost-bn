import { Request, Response } from 'express';
import CompanySavingsWithdrawalService from '../services/company-savings-withdrawal.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import LogUtils from '../utils/log.utils';

export default class CompanySavingsWithdrawalController {
  /**
   * Company creates a withdrawal request from savings (requires admin approval)
   */
  public static async createWithdrawalRequest(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId!; // Middleware ensures this exists

      const { amount, description } = req.body;

      if (!amount || amount <= 0) {
        res.status(400).json({
          success: false,
          error: 'Valid positive amount is required',
        });
        return;
      }

      const withdrawalRequest = await CompanySavingsWithdrawalService.createWithdrawalRequest({
        companyId,
        amount,
        description,
      });

      // Log withdrawal request creation
      if (req.company) {
        try {
          await LogUtils.logAction(
            'Company Savings Withdrawal Request',
            req.company.email,
            'COMPANY',
            req.company.email,
            'COMPANY',
            req.company.name,
            `Company ${req.company.name} requested withdrawal of $${amount} from savings`,
            {
              amount,
              description,
              withdrawalRequestId: withdrawalRequest._id,
              status: 'pending',
              createdAt: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log withdrawal request:', logError);
        }
      }

      res.status(201).json({
        success: true,
        message: 'Withdrawal request submitted successfully. Awaiting admin approval.',
        data: withdrawalRequest,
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
      const adminId = req.userId!;

      // First approve the withdrawal
      await CompanySavingsWithdrawalService.approveWithdrawal({
        withdrawalId,
        adminId,
      });

      // Then process it (move the money)
      const result = await CompanySavingsWithdrawalService.processWithdrawal(withdrawalId);

      res.status(200).json({
        success: true,
        message: 'Withdrawal approved and processed successfully',
        data: {
          withdrawal: result.withdrawal,
          newSavingsBalance: result.newSavingsBalance,
          newWalletBalance: result.newWalletBalance,
        },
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
   * Admin rejects a withdrawal request
   */
  public static async rejectWithdrawal(req: Request, res: Response): Promise<void> {
    try {
      const { withdrawalId } = req.params;
      const { rejectionReason } = req.body;
      const adminId = req.userId!;

      if (!rejectionReason) {
        res.status(400).json({
          success: false,
          error: 'Rejection reason is required',
        });
        return;
      }

      const rejectedWithdrawal = await CompanySavingsWithdrawalService.rejectWithdrawal({
        withdrawalId,
        adminId,
        rejectionReason,
      });

      res.status(200).json({
        success: true,
        message: 'Withdrawal request rejected',
        data: rejectedWithdrawal,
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
   * Admin gets all withdrawal requests (pending and processed)
   */
  public static async getWithdrawalRequests(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const status = req.query.status as string;

      const result = await CompanySavingsWithdrawalService.getWithdrawalRequests(
        page,
        limit,
        status
      );

      res.status(200).json({
        ...result,
        message: 'Withdrawal requests retrieved successfully',
      });
    } catch (error) {
      console.error('Error in getWithdrawalRequests:', error);
      res.status(500).json({ success: false, error: 'Internal server error' });
    }
  }

  /**
   * Company gets their withdrawal request history
   */
  public static async getCompanyWithdrawalHistory(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId!;

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await CompanySavingsWithdrawalService.getCompanyWithdrawals(
        companyId,
        page,
        limit
      );

      res.status(200).json({
        ...result,
        message: 'Withdrawal history retrieved successfully',
      });
    } catch (error) {
      console.error('Error in getCompanyWithdrawalHistory:', error);

      if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
  }

  /**
   * Company gets their pending withdrawal requests
   */
  public static async getCompanyPendingWithdrawals(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId!; // Middleware ensures this exists

      const pendingWithdrawals = await CompanySavingsWithdrawalService.getCompanyPendingWithdrawals(companyId);

      res.status(200).json({
        success: true,
        message: 'Pending withdrawals retrieved successfully',
        data: pendingWithdrawals,
      });
    } catch (error) {
      console.error('Error in getCompanyPendingWithdrawals:', error);

      if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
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
