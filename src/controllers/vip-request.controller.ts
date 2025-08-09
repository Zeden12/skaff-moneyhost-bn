import { Request, Response } from 'express';
import VIPRequestService from '../services/vip-request.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import LogUtils from '../utils/log.utils';

export default class VIPRequestController {
  /**
   * Create a VIP request for large transfer
   */
  public static async createVIPRequest(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId;
      if (!userId) {
        res.status(401).json({ success: false, error: 'User not authenticated' });
        return;
      }

      const { receiverProfileShareId, amount, note } = req.body;

      const vipRequest = await VIPRequestService.createVIPRequest({
        userId,
        receiverProfileShareId,
        amount,
        note,
      });

      // Log VIP request creation
      if (req.user) {
        try {
          await LogUtils.logAction(
            'VIP Transfer Request Created',
            req.user.email,
            'USER',
            receiverProfileShareId,
            'USER',
            null,
            `User ${req.user.email} created VIP transfer request of $${amount}`,
            {
              vipRequestId: vipRequest._id,
              receiverProfileShareId,
              amount,
              note,
              createdAt: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log VIP request creation:', logError);
        }
      }

      res.status(201).json({
        success: true,
        message: 'VIP request created successfully',
        data: { vipRequest },
      });
    } catch (error) {
      console.error('Error in createVIPRequest:', error);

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
   * Get user's VIP requests
   */
  public static async getUserVIPRequests(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId;
      if (!userId) {
        res.status(401).json({ success: false, error: 'User not authenticated' });
        return;
      }

      const vipRequests = await VIPRequestService.listUserRequests(userId);

      res.status(200).json({
        success: true,
        message: 'VIP requests retrieved successfully',
        data: { vipRequests },
      });
    } catch (error) {
      console.error('Error in getUserVIPRequests:', error);
      res.status(500).json({ success: false, error: 'Internal server error' });
    }
  }

  /**
   * Get pending VIP requests (Admin only)
   */
  public static async getPendingVIPRequests(req: Request, res: Response): Promise<void> {
    try {
      const vipRequests = await VIPRequestService.listPendingRequests();

      res.status(200).json({
        success: true,
        message: 'Pending VIP requests retrieved successfully',
        data: { vipRequests },
      });
    } catch (error) {
      console.error('Error in getPendingVIPRequests:', error);
      res.status(500).json({ success: false, error: 'Internal server error' });
    }
  }

  /**
   * Approve VIP request (Admin only)
   */
  public static async approveVIPRequest(req: Request, res: Response): Promise<void> {
    try {
      const adminId = req.userId;
      if (!adminId) {
        res.status(401).json({ success: false, error: 'Admin not authenticated' });
        return;
      }

      const { requestId } = req.params;
      const { adminNotes } = req.body;

      const { vipRequest, transaction, receiverProfileShareId } =
        await VIPRequestService.approveRequest(requestId, adminId, adminNotes);

      // Log VIP request approval
      if (req.user) {
        try {
          await LogUtils.logAction(
            'VIP Transfer Request Approved',
            req.user.email,
            'ADMIN',
            vipRequest.userId.toString(),
            'USER',
            null,
            `Admin ${req.user.email} approved VIP transfer request of $${vipRequest.amount}`,
            {
              vipRequestId: requestId,
              amount: vipRequest.amount,
              adminNotes,
              approvedAt: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log VIP request approval:', logError);
        }
      }

      res.status(200).json({
        success: true,
        message: 'VIP request approved and transfer completed',
        data: { vipRequest, transaction, receiverProfileShareId },
      });
    } catch (error) {
      console.error('Error in approveVIPRequest:', error);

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
   * Reject VIP request (Admin only)
   */
  public static async rejectVIPRequest(req: Request, res: Response): Promise<void> {
    try {
      const adminId = req.userId;
      if (!adminId) {
        res.status(401).json({ success: false, error: 'Admin not authenticated' });
        return;
      }

      const { requestId } = req.params;
      const { adminNotes } = req.body;

      const vipRequest = await VIPRequestService.rejectRequest(requestId, adminId, adminNotes);

      // Log VIP request rejection
      if (req.user) {
        try {
          await LogUtils.logAction(
            'VIP Transfer Request Rejected',
            req.user.email,
            'ADMIN',
            vipRequest.userId.toString(),
            'USER',
            null,
            `Admin ${req.user.email} rejected VIP transfer request of $${vipRequest.amount}`,
            {
              vipRequestId: requestId,
              amount: vipRequest.amount,
              adminNotes,
              rejectedAt: new Date(),
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log VIP request rejection:', logError);
        }
      }

      res.status(200).json({
        success: true,
        message: 'VIP request rejected',
        data: { vipRequest },
      });
    } catch (error) {
      console.error('Error in rejectVIPRequest:', error);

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
   * Get VIP request by ID
   */
  public static async getVIPRequestById(req: Request, res: Response): Promise<void> {
    try {
      const { requestId } = req.params;

      const vipRequest = await VIPRequestService.getVIPRequestById(requestId);

      res.status(200).json({
        success: true,
        message: 'VIP request retrieved successfully',
        data: { vipRequest },
      });
    } catch (error) {
      console.error('Error in getVIPRequestById:', error);

      if (error instanceof NotFoundError) {
        res.status(404).json({ success: false, error: error.message });
      } else {
        res.status(500).json({ success: false, error: 'Internal server error' });
      }
    }
  }
}
