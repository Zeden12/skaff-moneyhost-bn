import mongoose, { Schema, Document } from 'mongoose';

export interface ICompanySavings extends Document {
  companyId: mongoose.Types.ObjectId;
  amount: number;
  description?: string;
  transactionType: 'deposit' | 'withdrawal';
  savingsWithdrawalId?: mongoose.Types.ObjectId; // Reference to withdrawal request if applicable
  createdAt: Date;
  updatedAt: Date;
}

const CompanySavingsSchema = new Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    amount: { type: Number, required: true },
    description: { type: String },
    transactionType: { type: String, enum: ['deposit', 'withdrawal'], required: true },
    savingsWithdrawalId: { type: mongoose.Schema.Types.ObjectId, ref: 'CompanySavingsWithdrawal' },
  },
  { timestamps: true }
);

// Index for better query performance
CompanySavingsSchema.index({ companyId: 1, createdAt: -1 });

export default mongoose.model<ICompanySavings>('CompanySavings', CompanySavingsSchema);
