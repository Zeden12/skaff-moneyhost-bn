import mongoose, { Document, Schema } from 'mongoose';

export interface IOTP extends Document {
  userId: mongoose.Types.ObjectId;
  email: string;
  otp: string;
  purpose:
    | 'withdrawal'
    | 'transfer'
    | 'investment'
    | 'general'
    | 'company-savings'
    | 'company-payouts'
    | 'vip-transfer';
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
      required: true,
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
OTPSchema.index({ email: 1, otp: 1 });

export default mongoose.model<IOTP>('OTP', OTPSchema);
