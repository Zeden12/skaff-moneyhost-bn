import mongoose, { Schema, Document } from 'mongoose';

export interface IWithdrawal extends Document {
  userId?: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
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
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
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

// Add validation to ensure either userId or companyId is provided
WithdrawalSchema.pre('save', function() {
  if (!this.userId && !this.companyId) {
    throw new Error('Either userId or companyId must be provided');
  }
  if (this.userId && this.companyId) {
    throw new Error('Cannot have both userId and companyId');
  }
});

export default mongoose.model<IWithdrawal>('Withdrawal', WithdrawalSchema);
