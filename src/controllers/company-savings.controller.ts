import { Request, Response } from 'express';
import CompanySavingsService from '../services/company-savings.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import { ForbiddenError } from '../errors/forbidden.error';
import LogUtils from '../utils/log.utils';

export default class CompanySavingsController {
  /**
   * Company saves money from their wallet to savings
   */
  public static async saveMoney(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      if (!companyId) {
        res.status(401).json({ success: false, error: 'Company not authenticated' });
        return;
      }

      const { amount, description } = req.body;

      const result = await CompanySavingsService.createSavings({
        companyId,
        amount,
        description,
      });

      // Log savings creation
      if (req.company) {
        try {
          await LogUtils.logAction(
            'Company Savings Deposit',
            req.company.email,
            'COMPANY',
            req.company.email,
            'COMPANY',
            req.company.name,
            `Company ${req.company.name} saved $${amount} to savings`,
            {
              amount,
              description,
              newSavingsBalance: result.newSavingsBalance,
              newWalletBalance: result.newWalletBalance,
              createdAt: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log savings creation:', logError);
        }
      }

      res.status(201).json({
        success: true,
        data: {
          savings: result.savings,
          newSavingsBalance: result.newSavingsBalance,
          newWalletBalance: result.newWalletBalance,
        },
        message: 'Money saved successfully',
      });
    } catch (error) {
      console.error('Error in saveMoney:', error);

      if (error instanceof ValidationError) {
        res.status(400).json({ success: false, error: error.message });
      } else if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else if (error instanceof ForbiddenError) {
        res.status(403).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
  }

  /**
   * Get company's savings balance
   */
  public static async getSavingsBalance(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      if (!companyId) {
        res.status(401).json({ success: false, error: 'Company not authenticated' });
        return;
      }

      const balance = await CompanySavingsService.getSavingsBalance(companyId);

      res.status(200).json({
        success: true,
        data: { savingsBalance: balance },
        message: 'Savings balance retrieved successfully',
      });
    } catch (error) {
      console.error('Error in getSavingsBalance:', error);

      if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
  }

  /**
   * Get company's savings history
   */
  public static async getSavingsHistory(req: Request, res: Response): Promise<void> {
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
      });

      res.status(200).json({
        ...history,
        message: 'Savings history retrieved successfully',
      });
    } catch (error) {
      console.error('Error in getSavingsHistory:', error);

      if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
  }

  /**
   * Get company's savings summary
   */
  public static async getSavingsSummary(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      if (!companyId) {
        res.status(401).json({ success: false, error: 'Company not authenticated' });
        return;
      }

      const summary = await CompanySavingsService.getSavingsSummary(companyId);

      res.status(200).json({
        success: true,
        data: summary,
        message: 'Savings summary retrieved successfully',
      });
    } catch (error) {
      console.error('Error in getSavingsSummary:', error);

      if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
  }
}
