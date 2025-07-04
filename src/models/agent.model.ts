import mongoose, { Schema, Document } from 'mongoose';

export interface IAgent extends Document {
  branchName: string;
  location: string;
  phone: string;
  email: string;
  wallet?: mongoose.Types.ObjectId;
  usersServed: number;
  isBanned: boolean;
  createdAt: Date;
  updatedAt: Date;
  user?: mongoose.Types.ObjectId;
  inviteToken?: string;
  inviteTokenExpires?: Date;
}

const AgentSchema = new Schema(
  {
    branchName: String,
    location: String,
    phone: String,
    email: String,
    wallet: { type: mongoose.Schema.Types.ObjectId, ref: 'Wallet' },
    usersServed: { type: Number, default: 0 },
    isBanned: { type: Boolean, default: false },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    inviteToken: { type: String },
    inviteTokenExpires: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model<IAgent>('Agent', AgentSchema);
