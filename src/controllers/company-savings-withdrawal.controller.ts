import { Request, Response } from 'express';
import CompanySavingsService from '../services/company-savings.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import LogUtils from '../utils/log.utils';

export default class CompanySavingsWithdrawalController {
  /**
   * Company withdraws money from savings to main wallet
   */
  public static async withdrawFromSavings(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      if (!companyId) {
        res.status(401).json({ success: false, error: 'Company not authenticated' });
        return;
      }

      const { amount, description } = req.body;

      if (!amount || amount <= 0) {
        res.status(400).json({
          success: false,
          error: 'Valid positive amount is required',
        });
        return;
      }

      const result = await CompanySavingsService.withdrawFromSavings({
        companyId,
        amount,
        description,
      });

      // Log withdrawal action
      if (req.company) {
        try {
          await LogUtils.logAction(
            'Company Savings Withdrawal',
            req.company.email,
            'COMPANY',
            req.company.email,
            'COMPANY',
            req.company.name,
            `Company ${req.company.name} withdrew $${amount} from savings to main wallet`,
            {
              amount,
              description,
              withdrawalId: result.withdrawal._id,
              newSavingsBalance: result.newSavingsBalance,
              newWalletBalance: result.newWalletBalance,
              createdAt: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log savings withdrawal:', logError);
        }
      }

      res.status(201).json({
        success: true,
        message: 'Money withdrawn from savings successfully',
        data: {
          withdrawal: result.withdrawal,
          newSavingsBalance: result.newSavingsBalance,
          newWalletBalance: result.newWalletBalance,
        },
      });
    } catch (error) {
      console.error('Error in withdrawFromSavings:', error);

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
   * Company gets their withdrawal history
   */
  public static async getWithdrawalHistory(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      if (!companyId) {
        res.status(401).json({ success: false, error: 'Company not authenticated' });
        return;
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const history = await CompanySavingsService.getSavingsHistory({
        companyId,
        page,
        limit,
        transactionType: 'withdrawal',
      });

      res.status(200).json({
        success: true,
        message: 'Withdrawal history retrieved successfully',
        data: history,
      });
    } catch (error) {
      console.error('Error in getWithdrawalHistory:', error);
      res.status(500).json({ success: false, error: 'Internal server error' });
    }
  }
}
