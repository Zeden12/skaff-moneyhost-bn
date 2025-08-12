import Transaction, { ITransaction } from '../models/transaction.model';
import User from '../models/user.model';
import Wallet from '../models/wallet.model';
import mongoose from 'mongoose';
import { ForbiddenError } from '../errors/forbidden.error';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import config from '../config/env.config';
import { VIPRequiredError } from '../errors/vip-required.error';

interface CreateTransactionInput {
  senderUserId: string;
  receiverProfileShareId: string;
  amount: number;
  description?: string;
  isVip?: boolean;
}

interface TransactionFilters {
  userId?: string;
  status?: string;
  startDate?: Date;
  endDate?: Date;
  page: number;
  limit: number;
}

export default class TransactionService {
  // Generate unique transaction reference
  private static generateTransactionReference(): string {
    const timestamp = Date.now().toString();
    const random = Math.random().toString(36).substring(2, 8);
    return `TXN_${timestamp}_${random}`.toUpperCase();
  }

  // Create a peer-to-peer transaction
  public static async createTransaction({
    senderUserId,
    receiverProfileShareId,
    amount,
    description,
    isVip = false,
  }: CreateTransactionInput): Promise<ITransaction> {
    // Validation
    if (!senderUserId || !receiverProfileShareId || !amount || amount <= 0) {
      throw new ValidationError('Invalid transaction data');
    }

    // Check transfer limit for regular transactions (not VIP)
    if (!isVip && amount > config.maxTransfer) {
      throw new VIPRequiredError(
        `Amount exceeds maximum allowed (${config.maxTransfer}). Please use VIP room for large transfers.`
      );
    }

    // Find receiver by profile share ID
    const receiver = await User.findOne({ profileShareId: receiverProfileShareId });
    if (!receiver) {
      throw new NotFoundError('Receiver not found with provided profile link');
    }

    const receiverUserId = receiver._id.toString();

    if (senderUserId === receiverUserId) {
      throw new ValidationError('Cannot transfer to yourself');
    }

    // Verify sender exists and is not banned
    const sender = await User.findById(senderUserId);

    if (!sender) {
      throw new NotFoundError('Sender not found');
    }

    if (sender.isBanned) {
      throw new ForbiddenError('Sender account is banned');
    }

    if (receiver.isBanned) {
      throw new ForbiddenError('Receiver account is banned');
    }

    // Only users can make peer-to-peer transactions
    if (sender.role !== 'user' || receiver.role !== 'user') {
      throw new ForbiddenError('Only regular users can make peer-to-peer transactions');
    }

    // Check sender's wallet balance
    const senderWallet = await Wallet.findOne({
      ownerType: 'user',
      ownerId: senderUserId,
    });

    if (!senderWallet) {
      throw new NotFoundError('Sender wallet not found');
    }

    if (senderWallet.locked) {
      throw new ForbiddenError('Sender wallet is locked');
    }

    if (senderWallet.balance < amount) {
      throw new ValidationError('Insufficient balance');
    }

    // Check if receiver has a wallet, create if not
    let receiverWallet = await Wallet.findOne({
      ownerType: 'user',
      ownerId: receiverUserId,
    });

    if (!receiverWallet) {
      receiverWallet = await Wallet.create({
        ownerType: 'user',
        ownerId: receiverUserId,
        balance: 0,
      });
    }

    if (receiverWallet.locked) {
      throw new ForbiddenError('Receiver wallet is locked');
    }

    // Start transaction
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Create transaction record - transaction happens immediately
      const transaction = await Transaction.create(
        [
          {
            senderUserId,
            receiverUserId,
            amount,
            description,
            transactionReference: this.generateTransactionReference(),
            status: 'completed',
            transactionType: 'peer_to_peer',
            completedAt: new Date(),
          },
        ],
        { session }
      );

      // Update wallets
      await Wallet.updateOne(
        { _id: senderWallet._id },
        { $inc: { balance: -amount } },
        { session }
      );

      await Wallet.updateOne(
        { _id: receiverWallet._id },
        { $inc: { balance: amount } },
        { session }
      );

      await session.commitTransaction();

      // Return the completed transaction with populated user data
      const completedTransaction = await Transaction.findById(transaction[0]._id)
        .populate('senderUserId', 'firstName lastName email')
        .populate('receiverUserId', 'firstName lastName email');

      return completedTransaction!;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  // Get user transactions (both sent and received) - Admin can view all
  public static async getUserTransactions({
    userId,
    status,
    startDate,
    endDate,
    page,
    limit,
  }: TransactionFilters) {
    const skip = (page - 1) * limit;

    // Build query - if userId is provided, filter by that user, otherwise get all (for admin)
    const query: any = {
      transactionType: 'peer_to_peer',
    };

    if (userId) {
      query.$or = [{ senderUserId: userId }, { receiverUserId: userId }];
    }

    if (status) {
      query.status = status;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = startDate;
      if (endDate) query.createdAt.$lte = endDate;
    }

    const [transactions, total] = await Promise.all([
      Transaction.find(query)
        .populate('senderUserId', 'firstName lastName email')
        .populate('receiverUserId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Transaction.countDocuments(query),
    ]);

    // Add transaction direction for each transaction (only if userId is provided)
    const transactionsWithDirection = transactions.map((transaction) => ({
      ...transaction,
      direction: userId
        ? transaction.senderUserId._id.toString() === userId
          ? 'sent'
          : 'received'
        : null,
    }));

    return {
      success: true,
      data: {
        transactions: transactionsWithDirection,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    };
  }

  // Get transaction by reference
  public static async getTransactionByReference(transactionReference: string) {
    const transaction = await Transaction.findOne({ transactionReference })
      .populate('senderUserId', 'firstName lastName email')
      .populate('receiverUserId', 'firstName lastName email');

    if (!transaction) {
      throw new NotFoundError('Transaction not found');
    }

    return transaction;
  }

  // Get transaction statistics for a user
  public static async getUserTransactionStats(userId: string) {
    const stats = await Transaction.aggregate([
      {
        $match: {
          $or: [
            { senderUserId: new mongoose.Types.ObjectId(userId) },
            { receiverUserId: new mongoose.Types.ObjectId(userId) },
          ],
          transactionType: 'peer_to_peer',
        },
      },
      {
        $group: {
          _id: null,
          totalTransactions: { $sum: 1 },
          totalSent: {
            $sum: {
              $cond: [
                { $eq: ['$senderUserId', new mongoose.Types.ObjectId(userId)] },
                '$amount',
                0,
              ],
            },
          },
          totalReceived: {
            $sum: {
              $cond: [
                { $eq: ['$receiverUserId', new mongoose.Types.ObjectId(userId)] },
                '$amount',
                0,
              ],
            },
          },
          completedTransactions: {
            $sum: {
              $cond: [{ $eq: ['$status', 'completed'] }, 1, 0],
            },
          },
          failedTransactions: {
            $sum: {
              $cond: [{ $eq: ['$status', 'failed'] }, 1, 0],
            },
          },
        },
      },
    ]);

    return (
      stats[0] || {
        totalTransactions: 0,
        totalSent: 0,
        totalReceived: 0,
        completedTransactions: 0,
        failedTransactions: 0,
      }
    );
  }

  // Get user profile by share ID
  public static async getUserByShareId(profileShareId: string) {
    const user = await User.findOne({
      profileShareId,
      role: 'user',
      isBanned: false,
    }).select('firstName lastName email profileShareId');

    if (!user) {
      throw new NotFoundError('User not found with provided profile link');
    }

    return user;
  }

  // Generate or get user's profile sharing link
  public static async getUserProfileLink(userId: string) {
    const user = await User.findById(userId);

    if (!user) {
      throw new NotFoundError('User not found');
    }

    return {
      profileShareId: user.profileShareId,
      shareLink: `${process.env.CLIENT_URL || 'http://localhost:3000'}/send-money/${user.profileShareId}`,
      userInfo: {
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
      },
    };
  }
}
