import mongoose, { Schema, Document } from 'mongoose';

export interface IInvestmentRound extends Document {
  _id: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  globalPeriodId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  sharePrice: number;
  interestRate: number;
  maturityDate?: Date;
  status: 'upcoming' | 'active' | 'closed' | 'matured' | 'paid_out';
  totalShares: number;
  availableShares: number;
  soldShares: number;
  totalInvestmentAmount: number;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvestmentRoundSchema = new Schema(
  {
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
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    sharePrice: {
      type: Number,
      required: true,
      min: 0.01,
    },
    interestRate: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    maturityDate: {
      type: Date,
      required: false,
    },
    status: {
      type: String,
      enum: ['upcoming', 'active', 'closed', 'matured', 'paid_out'],
      default: 'upcoming',
    },
    totalShares: {
      type: Number,
      required: true,
      min: 1,
    },
    availableShares: {
      type: Number,
      required: true,
      min: 0,
    },
    soldShares: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalInvestmentAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

// Indexes for better query performance
InvestmentRoundSchema.index({ status: 1 });
InvestmentRoundSchema.index({ companyId: 1, status: 1 });
InvestmentRoundSchema.index({ globalPeriodId: 1 });
InvestmentRoundSchema.index({ companyId: 1, globalPeriodId: 1 });
InvestmentRoundSchema.index({ maturityDate: 1 });

// Pre-save middleware to initialize available shares
InvestmentRoundSchema.pre('save', function (next) {
  try {
    // Initialize availableShares if not set
    if (!this.availableShares) {
      this.availableShares = this.totalShares;
    }

    next();
  } catch (error) {
    next(error as Error);
  }
});

// Virtual for calculating days until maturity
InvestmentRoundSchema.virtual('daysUntilMaturity').get(function () {
  if (!this.maturityDate) return 0;
  const now = new Date();
  const timeDiff = this.maturityDate.getTime() - now.getTime();
  return Math.ceil(timeDiff / (1000 * 3600 * 24));
});

export default mongoose.model<IInvestmentRound>('InvestmentRound', InvestmentRoundSchema);
