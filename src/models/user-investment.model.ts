import mongoose, { Schema, Document } from 'mongoose';
import { InvestmentDuration } from './investment-round.model';

export interface IUserInvestment extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  globalPeriodId: mongoose.Types.ObjectId;
  investmentRoundId: mongoose.Types.ObjectId;
  sharesOwned: number;
  sharePrice: number;
  totalInvested: number;
  investmentDuration: InvestmentDuration;
  interestRate: number;
  expectedReturn: number;
  status: 'active' | 'matured' | 'paid_out' | 'cancelled';
  investmentDate: Date;
  maturityDate: Date;
  payoutDate?: Date;
  payoutAmount?: number;
  paidOutAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserInvestmentSchema = new Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
    },
    globalPeriodId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GlobalInvestmentPeriod',
      required: true,
    },
    investmentRoundId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InvestmentRound',
      required: true,
    },
    sharesOwned: {
      type: Number,
      required: true,
      min: 1,
    },
    sharePrice: {
      type: Number,
      required: true,
      min: 0.01,
    },
    totalInvested: {
      type: Number,
      required: true,
      min: 0.01,
    },
    investmentDuration: {
      type: Number,
      required: true,
      enum: [3, 6, 12, 24],
    },
    interestRate: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    expectedReturn: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['active', 'matured', 'paid_out', 'cancelled'],
      default: 'active',
    },
    investmentDate: {
      type: Date,
      default: Date.now,
    },
    maturityDate: {
      type: Date,
      required: true,
    },
    payoutDate: Date,
    payoutAmount: Number,
    paidOutAt: Date,
  },
  { timestamps: true }
);

// Compound indexes for better query performance
// Note: Allowing multiple investments per user in same round with different durations
UserInvestmentSchema.index({ userId: 1, companyId: 1, globalPeriodId: 1, investmentDuration: 1 });
UserInvestmentSchema.index({ userId: 1, status: 1 });
UserInvestmentSchema.index({ companyId: 1, globalPeriodId: 1, status: 1 });
UserInvestmentSchema.index({ globalPeriodId: 1, status: 1 });
UserInvestmentSchema.index({ investmentRoundId: 1, status: 1 });
UserInvestmentSchema.index({ maturityDate: 1, status: 1 });
UserInvestmentSchema.index({ investmentDuration: 1, status: 1 });

// Remove any unique constraints that might prevent multiple investments
// Users should be able to invest multiple times in same round with different durations

// Virtual for calculating days until maturity
UserInvestmentSchema.virtual('daysUntilMaturity').get(function () {
  if (this.status !== 'active') return 0;
  const now = new Date();
  const timeDiff = this.maturityDate.getTime() - now.getTime();
  return Math.max(0, Math.ceil(timeDiff / (1000 * 3600 * 24)));
});

// Virtual for calculating potential profit
UserInvestmentSchema.virtual('potentialProfit').get(function () {
  return this.expectedReturn - this.totalInvested;
});

export default mongoose.model<IUserInvestment>('UserInvestment', UserInvestmentSchema);
