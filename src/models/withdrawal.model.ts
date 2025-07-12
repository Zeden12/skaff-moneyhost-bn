import mongoose, { Schema, Document } from 'mongoose';

export interface IWithdrawal extends Document {
  userId: mongoose.Types.ObjectId;
  agentUserId: mongoose.Types.ObjectId;
  amount: number;
  status: 'pending' | 'agent_approved' | 'admin_approved' | 'completed' | 'rejected';
  agentApprovedAt?: Date;
  adminApprovedAt?: Date;
  userConfirmedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const WithdrawalSchema = new Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    agentUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // References User where role='agent'
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'agent_approved', 'admin_approved', 'completed', 'rejected'],
      default: 'pending',
    },
    agentApprovedAt: { type: Date },
    adminApprovedAt: { type: Date },
    userConfirmedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model<IWithdrawal>('Withdrawal', WithdrawalSchema);
