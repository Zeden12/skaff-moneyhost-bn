import mongoose, { Schema, Document } from 'mongoose';

export interface IAgent extends Document {
  branchName: string;
  location: string;
  contact: string;
  wallet?: mongoose.Types.ObjectId;
  usersServed: number;
  isBanned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AgentSchema = new Schema(
  {
    branchName: String,
    location: String,
    contact: String,
    wallet: { type: mongoose.Schema.Types.ObjectId, ref: 'Wallet' },
    usersServed: { type: Number, default: 0 },
    isBanned: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model<IAgent>('Agent', AgentSchema);
