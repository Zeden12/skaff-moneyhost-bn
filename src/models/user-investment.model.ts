import mongoose, { Schema, Document } from 'mongoose';

export interface IUserInvestment extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  investmentRoundId: mongoose.Types.ObjectId;
  sharesOwned: number;
  totalInvested: number;
  expectedReturn: number;
  status: 'active' | 'matured' | 'paid_out' | 'cancelled';
  investmentDate: Date;
  maturityDate: Date;
  payoutDate?: Date;
  payoutAmount?: number;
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
    totalInvested: {
      type: Number,
      required: true,
      min: 0.01,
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
  },
  { timestamps: true }
);

// Compound index to ensure one investment per user per round
UserInvestmentSchema.index({ userId: 1, investmentRoundId: 1 }, { unique: true });

UserInvestmentSchema.index({ userId: 1, status: 1 });
UserInvestmentSchema.index({ investmentRoundId: 1, status: 1 });
UserInvestmentSchema.index({ maturityDate: 1, status: 1 });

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
