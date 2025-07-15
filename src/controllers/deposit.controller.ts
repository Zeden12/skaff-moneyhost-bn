import { Request, Response } from 'express';
import DepositService from '../services/deposit.service';
import LogService from '../services/log.service';
import { ForbiddenError } from '../errors/forbidden.error';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';

export default class DepositController {
  public static async createDeposit(req: Request, res: Response) {
    try {
      const userId = req.userId;
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const { agentUserId, amount } = req.body;

      const deposit = await DepositService.createDeposit({ userId, agentUserId, amount });

      // Log the deposit creation
      await LogService.logDepositAction({
        action: 'DEPOSIT_CREATED',
        depositId: (deposit as any)._id.toString(),
        userId,
        agentId: agentUserId,
        amount,
        status: 'pending',
        message: `Deposit of ${amount} created by user ${userId} for agent ${agentUserId}`,
        req,
      });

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

      // Log the deposit approval
      await LogService.logDepositAction({
        action: 'DEPOSIT_APPROVED',
        depositId,
        agentId: agentUserId,
        userId: (deposit as any).userId,
        amount: (deposit as any).amount,
        status: 'approved',
        message: `Deposit ${depositId} approved by agent ${agentUserId}`,
        req,
      });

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
