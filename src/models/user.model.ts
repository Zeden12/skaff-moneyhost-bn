import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  photoUrl?: string;
  role: 'user' | 'admin' | 'agent';
  wallet?: mongoose.Types.ObjectId;
  profileShareId: string;
  isVerified: boolean;
  isEmailVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationTokenExpires?: Date;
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
    phone: { type: String, required: true },
    password: String,
    photoUrl: String,
    role: { type: String, enum: ['user', 'admin', 'agent'], default: 'user' },
    wallet: { type: mongoose.Schema.Types.ObjectId, ref: 'Wallet' },
    profileShareId: { type: String, unique: true, required: true },
    isVerified: { type: Boolean, default: false },
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationToken: String,
    emailVerificationTokenExpires: Date,
    isBanned: { type: Boolean, default: false },
    resetPasswordToken: String,
    resetPasswordExpires: Date,
  },
  { timestamps: true }
);

// Generate unique profile share ID before saving
UserSchema.pre('save', function (next) {
  if (!this.profileShareId) {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    this.profileShareId = `${timestamp}${random}`.toUpperCase();
  }
  next();
});

export default mongoose.model<IUser>('User', UserSchema);
