import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  photoUrl?: string;
  role: 'user' | 'admin';
  wallet?: mongoose.Types.ObjectId;
  isVerified: boolean;
  isBanned: boolean;
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema(
  {
    firstName: String,
    lastName: String,
    email: { type: String, unique: true },
    password: String,
    photoUrl: String,
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    wallet: { type: mongoose.Schema.Types.ObjectId, ref: 'Wallet' },
    isVerified: { type: Boolean, default: false },
    isBanned: { type: Boolean, default: false },
    resetPasswordToken: String,
    resetPasswordExpires: Date,
  },
  { timestamps: true }
);

export default mongoose.model<IUser>('User', UserSchema);
