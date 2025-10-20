import mongoose, { Document, Schema } from 'mongoose';

export interface IOTP extends Document {
  userId?: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId;
  email: string;
  otp: string;
  purpose:
    | 'withdrawal'
    | 'transfer'
    | 'investment'
    | 'general'
    | 'company-savings'
    | 'company-payouts'
    | 'vip-transfer'
    | 'delete-user'
    | 'delete-company'
    | 'delete-agent';
  metadata?: {
    amount?: number;
    recipientId?: string;
    companyId?: string;
    withdrawalId?: string;
    transactionId?: string;
  };
  verified: boolean;
  expiresAt: Date;
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
}

const OTPSchema = new Schema<IOTP>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    companyId: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
    },
    email: {
      type: String,
      required: true,
    },
    otp: {
      type: String,
      required: true,
    },
    purpose: {
      type: String,
      enum: [
        'withdrawal',
        'transfer',
        'investment',
        'general',
        'company-savings',
        'company-payouts',
        'vip-transfer',
        'delete-user',
        'delete-company',
        'delete-agent',
      ],
      required: true,
    },
    metadata: {
      amount: Number,
      recipientId: String,
      companyId: String,
      withdrawalId: String,
      transactionId: String,
    },
    verified: {
      type: Boolean,
      default: false,
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 10 * 60 * 1000), // 10 minutes from now
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 3,
    },
  },
  {
    timestamps: true,
  }
);

// Index for automatic deletion of expired OTPs
OTPSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Index for efficient queries
OTPSchema.index({ userId: 1, purpose: 1, verified: 1 });
OTPSchema.index({ companyId: 1, purpose: 1, verified: 1 });
OTPSchema.index({ email: 1, otp: 1 });

// Add validation to ensure either userId or companyId is provided
OTPSchema.pre('save', function() {
  if (!this.userId && !this.companyId) {
    throw new Error('Either userId or companyId must be provided');
  }
  if (this.userId && this.companyId) {
    throw new Error('Cannot have both userId and companyId');
  }
});

export default mongoose.model<IOTP>('OTP', OTPSchema);
