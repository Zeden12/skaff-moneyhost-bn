import mongoose, { Schema, Document } from 'mongoose';

type VIPStatus = 'pending' | 'approved' | 'rejected';

export interface IVIPRequest extends Document {
  userId: mongoose.Types.ObjectId;
  toUserId: mongoose.Types.ObjectId;
  amount: number;
  note?: string;
  status: VIPStatus;
  adminId?: mongoose.Types.ObjectId;
  adminNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const VIPRequestSchema = new Schema<IVIPRequest>(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    toUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    note: String,
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    adminNotes: String,
  },
  { timestamps: true }
);

export default mongoose.model<IVIPRequest>('VIPRequest', VIPRequestSchema);
