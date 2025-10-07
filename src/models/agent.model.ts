import mongoose, { Schema, Document } from 'mongoose';

export interface IAgent extends Document {
  branchName: string;
  location: string;
  phone: string;
  email: string;
  usersServed: number;
  isBanned: boolean;
  status: 'invited' | 'registered';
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
    usersServed: { type: Number, default: 0 },
    isBanned: { type: Boolean, default: false },
    status: { type: String, enum: ['invited', 'registered'], default: 'invited' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    inviteToken: { type: String },
    inviteTokenExpires: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model<IAgent>('Agent', AgentSchema);
