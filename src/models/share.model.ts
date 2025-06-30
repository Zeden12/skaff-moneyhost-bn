import mongoose, { Schema, Document } from 'mongoose';

export interface IShare extends Document {
  company: mongoose.Types.ObjectId;
  price: number;
  interestRate: number;
  totalQuantity: number;
  availableQuantity: number;
  createdAt: Date;
  updatedAt: Date;
}

const ShareSchema = new Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    price: Number,
    interestRate: Number,
    totalQuantity: Number,
    availableQuantity: Number,
  },
  { timestamps: true }
);

export default mongoose.model<IShare>('Share', ShareSchema);
