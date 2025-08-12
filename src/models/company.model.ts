import mongoose, { Schema, Document } from 'mongoose';

export interface ICompany extends Document {
  name: string;
  type: string;
  location: string;
  wallet?: mongoose.Types.ObjectId;
  shares: mongoose.Types.ObjectId[];
  savingsBalance: number;
  createdAt: Date;
  updatedAt: Date;
  email: string;
  password: string;
}

const CompanySchema = new Schema(
  {
    name: String,
    type: String,
    location: String,
    wallet: { type: mongoose.Schema.Types.ObjectId, ref: 'Wallet' },
    shares: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Share' }],
    savingsBalance: { type: Number, default: 0 },
    email: { type: String, unique: true, required: true },
    password: { type: String, required: true },
  },
  { timestamps: true }
);

export default mongoose.model<ICompany>('Company', CompanySchema);
