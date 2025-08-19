import mongoose, { Schema, Document } from 'mongoose';
import { InvestmentDuration } from './investment-round.model';

// Interface for tracking individual interest payouts
export interface IInterestPayout {
  payoutDate: Date;
  interestPaid: number;
  periodStartDate: Date;
  periodEndDate: Date;
  transactionId?: mongoose.Types.ObjectId;
}

export interface IUserInvestment extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  globalPeriodId: mongoose.Types.ObjectId;
  investmentRoundId: mongoose.Types.ObjectId;
  sharesOwned: number;
  sharePrice: number;
  totalInvested: number; // Principal amount - stays constant
  investmentDuration: InvestmentDuration; // Keep original type (3 | 6 | 12 | 24)
  interestRate: number;

  // NEW: Interest-only payout system fields
  status: 'active' | 'withdrawn' | 'cancelled'; // Removed 'paid_out', 'matured'
  investmentDate: Date;
  nextMaturityDate: Date; // Rolling maturity date for next interest payout
  lastPayoutDate?: Date; // Last time interest was paid
  totalInterestPaid: number; // Cumulative interest received over time
  payoutHistory: IInterestPayout[]; // Array of all interest payouts

  capitalWithdrawalRequestDate?: Date;
  capitalWithdrawalStatus?: 'none' | 'requested' | 'approved' | 'completed';

  createdAt: Date;
  updatedAt: Date;

  // Virtual properties
  daysUntilNextPayout: number;
  nextInterestAmount: number;
  totalAccumulatedInterest: number;
  pendingInterest: number;

  // Instance methods
  recordInterestPayout(
    interestAmount: number,
    periodStart: Date,
    periodEnd: Date,
    transactionId?: mongoose.Types.ObjectId
  ): Promise<this>;
  requestCapitalWithdrawal(): Promise<this>;
  completeCapitalWithdrawal(): Promise<this>;
}

// Interest Payout Schema for tracking individual interest payments
const InterestPayoutSchema = new Schema<IInterestPayout>({
  payoutDate: {
    type: Date,
    required: true,
    default: Date.now,
  },
  interestPaid: {
    type: Number,
    required: true,
    min: 0,
  },
  periodStartDate: {
    type: Date,
    required: true,
  },
  periodEndDate: {
    type: Date,
    required: true,
  },
  transactionId: {
    type: Schema.Types.ObjectId,
    ref: 'Transaction',
    required: false,
  },
});

const UserInvestmentSchema = new Schema<IUserInvestment>(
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
      enum: [3, 6, 12, 24], // months
      required: true,
    },
    interestRate: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    // NEW: Interest-only payout system fields
    status: {
      type: String,
      enum: ['active', 'withdrawn', 'cancelled'],
      default: 'active',
      required: true,
    },
    investmentDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    nextMaturityDate: {
      type: Date,
      required: true,
    },
    lastPayoutDate: {
      type: Date,
      required: false,
    },
    totalInterestPaid: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    payoutHistory: {
      type: [InterestPayoutSchema],
      default: [],
    },

    // Optional: Capital withdrawal tracking
    capitalWithdrawalRequestDate: {
      type: Date,
      required: false,
    },
    capitalWithdrawalStatus: {
      type: String,
      enum: ['none', 'requested', 'approved', 'completed'],
      default: 'none',
      required: false,
    },
  },
  { timestamps: true }
);

// Compound indexes for better query performance - Updated for new interest-only system
UserInvestmentSchema.index({ userId: 1, companyId: 1, globalPeriodId: 1, investmentDuration: 1 });
UserInvestmentSchema.index({ userId: 1, status: 1 });
UserInvestmentSchema.index({ companyId: 1, globalPeriodId: 1, status: 1 });
UserInvestmentSchema.index({ globalPeriodId: 1, status: 1 });
UserInvestmentSchema.index({ investmentRoundId: 1, status: 1 });

// NEW: Updated indexes for interest-only payout system
UserInvestmentSchema.index({ nextMaturityDate: 1, status: 1 }); // For finding investments ready for payout
UserInvestmentSchema.index({ lastPayoutDate: 1, status: 1 }); // For tracking payout history
UserInvestmentSchema.index({ capitalWithdrawalStatus: 1, status: 1 }); // For capital withdrawal requests
UserInvestmentSchema.index({ investmentDuration: 1, status: 1 });

// Index for payout history search within documents
UserInvestmentSchema.index({ 'payoutHistory.payoutDate': 1 });
UserInvestmentSchema.index({ 'payoutHistory.transactionId': 1 });

// Remove any unique constraints that might prevent multiple investments
// Users should be able to invest multiple times in same round with different durations

// Instance method for recording an interest payout
UserInvestmentSchema.methods.recordInterestPayout = function (
  this: IUserInvestment,
  interestAmount: number,
  periodStart: Date,
  periodEnd: Date,
  transactionId?: mongoose.Types.ObjectId
) {
  const payout: IInterestPayout = {
    payoutDate: new Date(),
    interestPaid: interestAmount,
    periodStartDate: periodStart,
    periodEndDate: periodEnd,
    transactionId,
  };

  this.payoutHistory.push(payout);
  this.totalInterestPaid += interestAmount;
  this.lastPayoutDate = new Date();

  // Calculate next maturity date based on investment duration (in months)
  const durationInMonths = this.investmentDuration;
  const nextMaturity = new Date(this.nextMaturityDate);
  nextMaturity.setMonth(nextMaturity.getMonth() + durationInMonths);
  this.nextMaturityDate = nextMaturity;

  return this.save();
};

// Instance method for requesting capital withdrawal
UserInvestmentSchema.methods.requestCapitalWithdrawal = function (this: IUserInvestment) {
  if (this.status !== 'active') {
    throw new Error('Can only request withdrawal for active investments');
  }

  this.capitalWithdrawalRequestDate = new Date();
  this.capitalWithdrawalStatus = 'requested';

  return this.save();
};

// Instance method for completing capital withdrawal
UserInvestmentSchema.methods.completeCapitalWithdrawal = function (this: IUserInvestment) {
  this.status = 'withdrawn';
  this.capitalWithdrawalStatus = 'completed';

  return this.save();
};

// Virtual for calculating days until next interest payout
UserInvestmentSchema.virtual('daysUntilNextPayout').get(function (this: IUserInvestment) {
  if (this.status !== 'active') return 0;
  const now = new Date();
  const timeDiff = this.nextMaturityDate.getTime() - now.getTime();
  return Math.max(0, Math.ceil(timeDiff / (1000 * 3600 * 24)));
});

// Virtual for calculating next interest amount
UserInvestmentSchema.virtual('nextInterestAmount').get(function (this: IUserInvestment) {
  if (this.status !== 'active') return 0;

  // Calculate interest for the period (investmentDuration is in months)
  const durationInMonths = this.investmentDuration;
  const monthlyRate = this.interestRate / 100 / 12;
  return this.totalInvested * monthlyRate * durationInMonths;
});

// Virtual for calculating total accumulated interest (paid + pending)
UserInvestmentSchema.virtual('totalAccumulatedInterest').get(function (this: IUserInvestment) {
  const now = new Date();
  const timeSinceInvestment = now.getTime() - this.investmentDate.getTime();
  const daysElapsed = Math.floor(timeSinceInvestment / (1000 * 3600 * 24));
  const yearsElapsed = daysElapsed / 365;

  const totalAccumulated = this.totalInvested * (this.interestRate / 100) * yearsElapsed;
  return Math.max(0, totalAccumulated);
});

// Virtual for calculating pending interest (not yet paid)
UserInvestmentSchema.virtual('pendingInterest').get(function (this: IUserInvestment) {
  return Math.max(0, this.totalAccumulatedInterest - this.totalInterestPaid);
});

export default mongoose.model<IUserInvestment>('UserInvestment', UserInvestmentSchema);
