import mongoose, { Schema, Document } from 'mongoose';

export interface ICompany extends Document {
  name: string;
  type: string;
  location: string;
  wallet?: mongoose.Types.ObjectId;
  shares: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const CompanySchema = new Schema(
  {
    name: String,
    type: String,
    location: String,
    wallet: { type: mongoose.Schema.Types.ObjectId, ref: 'Wallet' },
    shares: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Share' }],
  },
  { timestamps: true }
);

export default mongoose.model<ICompany>('Company', CompanySchema);
