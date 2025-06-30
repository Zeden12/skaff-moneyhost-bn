import mongoose, { Schema, Document } from 'mongoose';

export interface IWallet extends Document {
  ownerType: 'user' | 'agent' | 'company';
  ownerId: mongoose.Types.ObjectId;
  balance: number;
  locked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const WalletSchema = new Schema(
  {
    ownerType: { type: String, enum: ['user', 'agent', 'company'] },
    ownerId: mongoose.Schema.Types.ObjectId,
    balance: { type: Number, default: 0 },
    locked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model<IWallet>('Wallet', WalletSchema);
