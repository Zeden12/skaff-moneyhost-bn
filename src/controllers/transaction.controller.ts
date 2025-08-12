import { Request, Response } from 'express';
import TransactionService from '../services/transaction.service';
import { ForbiddenError } from '../errors/forbidden.error';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import { VIPRequiredError } from '../errors/vip-required.error';

export default class TransactionController {
  /**
   * Create a peer-to-peer transaction
   */
  public static async createTransaction(req: Request, res: Response) {
    try {
      const senderUserId = req.userId;
      if (!senderUserId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const { receiverProfileShareId, amount, description, isVip = false } = req.body;

      const transaction = await TransactionService.createTransaction({
        senderUserId,
        receiverProfileShareId,
        amount,
        description,
        isVip,
      });

      return res.status(201).json({
        success: true,
        data: transaction,
        message: 'Transaction completed successfully',
      });
    } catch (error) {
      console.error('Error creating transaction:', error);

      if (error instanceof VIPRequiredError) {
        return res.status(202).json({
          success: false,
          code: 'VIP_REQUIRED',
          error: error.message,
        });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ error: error.message });
      }
      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }
      if (error instanceof ForbiddenError) {
        return res.status(403).json({ error: error.message });
      }

      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get user's transaction history
   */
  public static async getUserTransactions(req: Request, res: Response) {
    try {
      const userId = req.userId;
      const userRole = req.user?.role;

      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const { status, startDate, endDate, page = '1', limit = '10' } = req.query;

      // Parse and validate dates if provided
      let start: Date | undefined;
      let end: Date | undefined;

      if (startDate) {
        start = new Date(startDate as string);
        if (isNaN(start.getTime())) {
          return res.status(400).json({ error: 'Invalid start date format' });
        }
      }

      if (endDate) {
        end = new Date(endDate as string);
        if (isNaN(end.getTime())) {
          return res.status(400).json({ error: 'Invalid end date format' });
        }
      }

      if (start && end && start > end) {
        return res.status(400).json({ error: 'Start date cannot be after end date' });
      }

      // Parse pagination
      const pageNum = parseInt(page as string) || 1;
      const limitNum = parseInt(limit as string) || 10;

      if (pageNum < 1 || limitNum < 1) {
        return res.status(400).json({ error: 'Page and limit must be positive integers' });
      }

      if (limitNum > 100) {
        return res.status(400).json({ error: 'Limit cannot exceed 100' });
      }

      // Admin can view all transactions, users can only view their own
      const filterUserId = userRole === 'admin' ? undefined : userId;

      const result = await TransactionService.getUserTransactions({
        userId: filterUserId,
        status: status as string,
        startDate: start,
        endDate: end,
        page: pageNum,
        limit: limitNum,
      });

      return res.status(200).json(result);
    } catch (error) {
      console.error('Error getting user transactions:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get transaction by reference
   */
  public static async getTransactionByReference(req: Request, res: Response) {
    try {
      const { reference } = req.params;
      const userId = req.userId;

      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      if (!reference) {
        return res.status(400).json({ error: 'Transaction reference is required' });
      }

      const transaction = await TransactionService.getTransactionByReference(reference);

      // Check if user is involved in this transaction
      const isInvolved =
        transaction.senderUserId._id.toString() === userId ||
        transaction.receiverUserId._id.toString() === userId;

      if (!isInvolved) {
        return res.status(403).json({ error: 'Access denied to this transaction' });
      }

      // Add direction for the requesting user
      const direction = transaction.senderUserId._id.toString() === userId ? 'sent' : 'received';

      return res.status(200).json({
        success: true,
        data: {
          ...transaction.toObject(),
          direction,
        },
        message: 'Transaction retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting transaction by reference:', error);

      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }

      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get user transaction statistics
   * @route GET /api/transaction/stats
   */
  public static async getUserTransactionStats(req: Request, res: Response) {
    try {
      const userId = req.userId;
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const stats = await TransactionService.getUserTransactionStats(userId);

      return res.status(200).json({
        success: true,
        data: stats,
        message: 'Transaction statistics retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting transaction stats:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get user's profile sharing link
   */
  public static async getUserProfileLink(req: Request, res: Response) {
    try {
      const userId = req.userId;
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const profileLink = await TransactionService.getUserProfileLink(userId);

      return res.status(200).json({
        success: true,
        data: profileLink,
        message: 'Profile sharing link retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting profile link:', error);

      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }

      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get user profile by share ID (for sending money)
   */
  public static async getUserByShareId(req: Request, res: Response) {
    try {
      const { shareId } = req.params;

      if (!shareId) {
        return res.status(400).json({ error: 'Profile share ID is required' });
      }

      const user = await TransactionService.getUserByShareId(shareId);

      return res.status(200).json({
        success: true,
        data: user,
        message: 'User profile retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting user by share ID:', error);

      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }

      return res.status(500).json({ error: 'Internal server error' });
    }
  }
}
