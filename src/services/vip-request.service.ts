import VIPRequest, { IVIPRequest } from '../models/vip-request.model';
import TransactionService from './transaction.service';
import { WalletService } from './wallet.service';
import { NotFoundError } from '../errors/notfound.error';
import { ValidationError } from '../errors/validation.error';
import User from '../models/user.model';
import mongoose from 'mongoose';

export default class VIPRequestService {
  /**
   * Create a VIP request for large transfer
   */
  public static async createVIPRequest({
    userId,
    receiverProfileShareId,
    amount,
    note,
  }: {
    userId: string;
    receiverProfileShareId: string;
    amount: number;
    note?: string;
  }): Promise<IVIPRequest> {
    // Validate users exist (lookup recipient by profileShareId)
    const [user, toUser] = await Promise.all([
      User.findById(userId),
      User.findOne({ profileShareId: receiverProfileShareId }),
    ]);

    if (!user) throw new NotFoundError('User not found');
    if (!toUser) throw new NotFoundError('Recipient not found for provided profileShareId');

    if (userId === toUser._id.toString()) {
      throw new ValidationError('Cannot create VIP request to yourself');
    }

    // Check if user has sufficient balance for VIP request
    const userBalance = await WalletService.checkBalance('user', new mongoose.Types.ObjectId(userId));
    if (userBalance < amount) {
      throw new ValidationError('Insufficient balance for VIP request');
    }

    // Create VIP request
    const vipRequest = await VIPRequest.create({
      userId,
      toUserId: toUser._id,
      amount,
      note,
      status: 'pending',
    });

    return vipRequest;
  }

  /**
   * Get user's VIP requests
   */
  public static async listUserRequests(userId: string): Promise<IVIPRequest[]> {
    return VIPRequest.find({ userId })
      .populate('toUserId', 'firstName lastName email')
      .sort({ createdAt: -1 });
  }

  /**
   * Get all pending VIP requests (for admin)
   */
  public static async listPendingRequests(): Promise<IVIPRequest[]> {
    return VIPRequest.find({ status: 'pending' })
      .populate('userId toUserId', 'email firstName lastName')
      .sort({ createdAt: -1 });
  }

  /**
   * Approve VIP request and execute transfer
   */
  public static async approveRequest(
    requestId: string,
    adminId: string,
    adminNotes?: string
  ): Promise<{
    vipRequest: IVIPRequest;
    transaction: import('../models/transaction.model').ITransaction;
    receiverProfileShareId: string;
  }> {
    const vipRequest = await VIPRequest.findById(requestId).populate('toUserId');
    if (!vipRequest) throw new NotFoundError('VIP request not found');
    if (vipRequest.status !== 'pending') throw new ValidationError('Request already processed');

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Execute the transfer with VIP bypass and capture the resulting transaction
      // Extract the profileShareId from the populated toUserId
      const receiverProfileShareId = (vipRequest.toUserId as any).profileShareId;
      const transaction = await TransactionService.createTransaction({
        senderUserId: vipRequest.userId.toString(),
        receiverProfileShareId,
        amount: vipRequest.amount,
        description: vipRequest.note || 'VIP transfer',
        isVip: true, // This bypasses the limit check
      });

      // Update VIP request status
      vipRequest.status = 'approved';
      vipRequest.adminId = new mongoose.Types.ObjectId(adminId);
      vipRequest.adminNotes = adminNotes;
      await vipRequest.save({ session });

      await session.commitTransaction();
      return { vipRequest, transaction, receiverProfileShareId };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  /**
   * Reject VIP request
   */
  public static async rejectRequest(
    requestId: string,
    adminId: string,
    adminNotes: string
  ): Promise<IVIPRequest> {
    const vipRequest = await VIPRequest.findById(requestId);
    if (!vipRequest) throw new NotFoundError('VIP request not found');
    if (vipRequest.status !== 'pending') throw new ValidationError('Request already processed');

    vipRequest.status = 'rejected';
    vipRequest.adminId = new mongoose.Types.ObjectId(adminId);
    vipRequest.adminNotes = adminNotes;
    await vipRequest.save();

    return vipRequest;
  }

  /**
   * Get VIP request by ID
   */
  public static async getVIPRequestById(requestId: string): Promise<IVIPRequest> {
    const vipRequest = await VIPRequest.findById(requestId)
      .populate('userId toUserId', 'firstName lastName email')
      .populate('adminId', 'firstName lastName email');

    if (!vipRequest) throw new NotFoundError('VIP request not found');
    return vipRequest;
  }
}
