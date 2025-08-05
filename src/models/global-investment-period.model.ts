import mongoose, { Schema, Document } from 'mongoose';

export interface IGlobalInvestmentPeriod extends Document {
  _id: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  investmentStartDate: Date;
  investmentEndDate: Date;
  status: 'upcoming' | 'active' | 'closed' | 'completed';
  isActive: boolean; // Only one global period can be active at a time
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const GlobalInvestmentPeriodSchema = new Schema(
  {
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
    investmentStartDate: {
      type: Date,
      required: true,
    },
    investmentEndDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['upcoming', 'active', 'closed', 'completed'],
      default: 'upcoming',
    },
    isActive: {
      type: Boolean,
      default: false,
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
GlobalInvestmentPeriodSchema.index({ status: 1 });
GlobalInvestmentPeriodSchema.index({ investmentStartDate: 1, investmentEndDate: 1 });

// Ensure only one global period can be active at a time
GlobalInvestmentPeriodSchema.index(
  { isActive: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

// Pre-save middleware to validate dates and manage active status
GlobalInvestmentPeriodSchema.pre('save', async function (next) {
  try {
    // Validate dates
    if (this.investmentStartDate >= this.investmentEndDate) {
      return next(new Error('Investment start date must be before end date'));
    }

    // If setting this period as active, deactivate all others
    if (this.isActive) {
      await mongoose
        .model('GlobalInvestmentPeriod')
        .updateMany({ _id: { $ne: this._id } }, { isActive: false });
    }

    next();
  } catch (error) {
    next(error as Error);
  }
});

// Virtual for calculating remaining investment days
GlobalInvestmentPeriodSchema.virtual('daysRemainingForInvestment').get(function () {
  if (this.status !== 'active') return 0;
  const now = new Date();
  const timeDiff = this.investmentEndDate.getTime() - now.getTime();
  return Math.max(0, Math.ceil(timeDiff / (1000 * 3600 * 24)));
});

export default mongoose.model<IGlobalInvestmentPeriod>(
  'GlobalInvestmentPeriod',
  GlobalInvestmentPeriodSchema
);
