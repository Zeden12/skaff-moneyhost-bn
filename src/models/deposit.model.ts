import mongoose, { Schema, Document } from 'mongoose';

export interface IDeposit extends Document {
  userId: mongoose.Types.ObjectId;
  agentUserId: mongoose.Types.ObjectId; // This references the User ID where role='agent'
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const DepositSchema = new Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    agentUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // References User where role='agent'
    amount: { type: Number, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model<IDeposit>('Deposit', DepositSchema);
