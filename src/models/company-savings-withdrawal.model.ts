import mongoose, { Schema, Document } from 'mongoose';

export interface ICompanySavingsWithdrawal extends Document {
  companyId: mongoose.Types.ObjectId;
  agentUserId?: mongoose.Types.ObjectId;
  amount: number;
  status: 'pending' | 'admin_approved' | 'completed' | 'rejected';
  adminApprovedAt?: Date;
  adminApprovedBy?: mongoose.Types.ObjectId;
  completedAt?: Date;
  rejectedAt?: Date;
  rejectionReason?: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CompanySavingsWithdrawalSchema = new Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    agentUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'admin_approved', 'completed', 'rejected'],
      default: 'pending',
    },
    adminApprovedAt: { type: Date },
    adminApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    completedAt: { type: Date },
    rejectedAt: { type: Date },
    rejectionReason: { type: String },
    description: { type: String },
  },
  { timestamps: true }
);

// Indexes for better query performance
CompanySavingsWithdrawalSchema.index({ companyId: 1, status: 1 });
CompanySavingsWithdrawalSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model<ICompanySavingsWithdrawal>(
  'CompanySavingsWithdrawal',
  CompanySavingsWithdrawalSchema
);
