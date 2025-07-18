import { Request, Response } from 'express';
import DepositService from '../services/deposit.service';
import { ForbiddenError } from '../errors/forbidden.error';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import LogUtils from '../utils/log.utils';
import User from '../models/user.model';

export default class DepositController {
  public static async createDeposit(req: Request, res: Response) {
    try {
      const userId = req.userId;
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const { agentUserId, amount } = req.body;

      const deposit = await DepositService.createDeposit({ userId, agentUserId, amount });

      // Log deposit creation
      if (req.user) {
        try {
          // Get agent email from agentUserId
          const agent = await User.findById(agentUserId).select('email firstName lastName');
          const agentEmail = agent?.email || 'unknown';

          await LogUtils.logDepositCreation(
            req.user.email,
            agentEmail,
            amount,
            (deposit as any)._id.toString(),
            {
              createdAt: new Date(),
              agentName: agent ? `${agent.firstName} ${agent.lastName}` : 'Unknown Agent',
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log deposit creation:', logError);
        }
      }

      return res
        .status(201)
        .json({ success: true, data: deposit, message: 'Deposit initiated successfully' });
    } catch (error) {
      console.error('Error creating deposit:', error);

      if (error instanceof ValidationError) {
        return res.status(400).json({ error: error.message });
      }
      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }

      return res.status(500).json({ error: (error as Error).message || 'Internal server error' });
    }
  }

  public static async approveDeposit(req: Request, res: Response) {
    try {
      const depositId = req.params.id;
      const agentUserId = req.userId;

      if (!agentUserId) {
        return res.status(401).json({ error: 'Agent not authenticated' });
      }

      if (!depositId || typeof depositId !== 'string') {
        return res.status(400).json({ error: 'Invalid deposit ID' });
      }

      const deposit = await DepositService.approveDeposit({ depositId, agentUserId });

      // Log deposit approval
      if (req.user) {
        try {
          // Get user email from deposit userId
          const user = await User.findById((deposit as any).userId).select(
            'email firstName lastName'
          );
          const userEmail = user?.email || 'unknown';

          await LogUtils.logDepositApproval(
            req.user.email,
            req.user.role.toUpperCase() as 'ADMIN' | 'AGENT',
            userEmail,
            (deposit as any).amount,
            depositId,
            {
              approvedAt: new Date(),
              userName: user ? `${user.firstName} ${user.lastName}` : 'Unknown User',
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log deposit approval:', logError);
        }
      }

      return res
        .status(200)
        .json({ success: true, data: deposit, message: 'Deposit approved successfully' });
    } catch (error) {
      console.error('Error in approveDeposit:', error);

      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }
      if (error instanceof ForbiddenError) {
        return res.status(403).json({ error: error.message });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ error: error.message });
      }

      return res.status(500).json({ error: 'Internal server error' });
    }
  }
}
