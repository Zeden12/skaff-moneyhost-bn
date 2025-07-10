import mongoose, { Schema, Document } from 'mongoose';

export interface IWithdrawal extends Document {
  userId: mongoose.Types.ObjectId;
  agentId: mongoose.Types.ObjectId;
  amount: number;
  status: 'pending' | 'agent_approved' | 'user_approved' | 'completed' | 'rejected';
  agentApprovedAt?: Date;
  userApprovedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const WithdrawalSchema = new Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    agentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Agent', required: true },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'agent_approved', 'user_approved', 'completed', 'rejected'],
      default: 'pending',
    },
    agentApprovedAt: { type: Date },
    userApprovedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model<IWithdrawal>('Withdrawal', WithdrawalSchema);
