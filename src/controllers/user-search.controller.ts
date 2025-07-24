import { Request, Response } from 'express';
import Wallet from '../models/wallet.model';

export default class UserSearchController {
  /**
   * Get user's own wallet balance
   */
  public static async getWalletBalance(req: Request, res: Response) {
    try {
      const userId = req.userId;

      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const wallet = await Wallet.findOne({
        ownerType: 'user',
        ownerId: userId,
      });

      if (!wallet) {
        // Create wallet if it doesn't exist
        const newWallet = await Wallet.create({
          ownerType: 'user',
          ownerId: userId,
          balance: 0,
        });

        return res.status(200).json({
          success: true,
          data: {
            balance: newWallet.balance,
            locked: newWallet.locked,
          },
          message: 'Wallet retrieved successfully',
        });
      }

      return res.status(200).json({
        success: true,
        data: {
          balance: wallet.balance,
          locked: wallet.locked,
        },
        message: 'Wallet retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting wallet balance:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
}
