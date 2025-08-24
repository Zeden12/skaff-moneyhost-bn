import mongoose, { Schema, Document } from 'mongoose';

export interface ITransaction extends Document {
  _id: mongoose.Types.ObjectId;
  senderUserId: mongoose.Types.ObjectId;
  receiverUserId: mongoose.Types.ObjectId;
  amount: number;
  description?: string;
  status: 'pending' | 'completed' | 'failed';
  transactionType: 'peer_to_peer' | 'investment' | 'payout' | 'interest_payout' | 'capital_withdrawal';
  transactionReference: string;
  failureReason?: string;
  completedAt?: Date;
  relatedInvestmentId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TransactionSchema = new Schema(
  {
    senderUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    receiverUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    description: {
      type: String,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed'],
      default: 'pending',
    },
    transactionType: {
      type: String,
      enum: ['peer_to_peer', 'investment', 'payout', 'interest_payout', 'capital_withdrawal'],
      default: 'peer_to_peer',
    },
    transactionReference: {
      type: String,
      unique: true,
      required: true,
    },
    failureReason: String,
    completedAt: {
      type: Date,
    },
    relatedInvestmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UserInvestment',
    },
  },
  { timestamps: true }
);

// Index for faster queries
TransactionSchema.index({ senderUserId: 1, createdAt: -1 });
TransactionSchema.index({ receiverUserId: 1, createdAt: -1 });
TransactionSchema.index({ status: 1 });

export default mongoose.model<ITransaction>('Transaction', TransactionSchema);
