import mongoose, { Schema, Document } from 'mongoose';

export interface IDeposit extends Document {
  userId: mongoose.Types.ObjectId;
  agentId: mongoose.Types.ObjectId;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  userConfirmed: boolean;
  agentConfirmed: boolean;
  userConfirmedAt?: Date;
  agentConfirmedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const DepositSchema = new Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    agentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Agent', required: true },
    amount: { type: Number, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    userConfirmed: { type: Boolean, default: false },
    agentConfirmed: { type: Boolean, default: false },
    userConfirmedAt: { type: Date },
    agentConfirmedAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model<IDeposit>('Deposit', DepositSchema);
