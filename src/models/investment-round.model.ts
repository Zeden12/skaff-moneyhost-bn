import mongoose, { Schema, Document } from 'mongoose';

// Investment duration options
export type InvestmentDuration = 3 | 6 | 12 | 24; // months

export interface IInvestmentOption {
  duration: InvestmentDuration; // 3, 6, 12, or 24 months
  interestRate: number; // Annual interest rate percentage
  minInvestment: number; // Minimum investment amount
  maxInvestment?: number; // Maximum investment amount (optional)
}

export interface IInvestmentRound extends Document {
  _id: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  globalPeriodId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  sharePrice: number;
  investmentOptions: IInvestmentOption[]; // Multiple duration options with different rates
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
    investmentOptions: [
      {
        duration: {
          type: Number,
          required: true,
          enum: [3, 6, 12, 24], // Only allow 3, 6, 12, or 24 months
        },
        interestRate: {
          type: Number,
          required: true,
          min: 0,
          max: 100,
        },
        minInvestment: {
          type: Number,
          required: true,
          min: 1,
        },
        maxInvestment: {
          type: Number,
          min: 1,
        },
      },
    ],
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

// Pre-save middleware to initialize available shares and validate investment options
InvestmentRoundSchema.pre('save', function (next) {
  try {
    // Initialize availableShares if not set
    if (!this.availableShares) {
      this.availableShares = this.totalShares;
    }

    // Validate that investment options are properly configured
    if (this.investmentOptions && this.investmentOptions.length > 0) {
      for (const option of this.investmentOptions) {
        if (option.maxInvestment && option.maxInvestment < option.minInvestment) {
          throw new Error('Maximum investment cannot be less than minimum investment');
        }
      }
    }

    next();
  } catch (error) {
    next(error as Error);
  }
});

// Method to get investment option by duration
InvestmentRoundSchema.methods.getInvestmentOption = function (duration: InvestmentDuration) {
  return this.investmentOptions.find((option: IInvestmentOption) => option.duration === duration);
};

// Method to calculate maturity date for a specific investment
InvestmentRoundSchema.methods.calculateMaturityDate = function (
  investmentDate: Date,
  duration: InvestmentDuration
) {
  const maturityDate = new Date(investmentDate);
  maturityDate.setMonth(maturityDate.getMonth() + duration);
  return maturityDate;
};

export default mongoose.model<IInvestmentRound>('InvestmentRound', InvestmentRoundSchema);
