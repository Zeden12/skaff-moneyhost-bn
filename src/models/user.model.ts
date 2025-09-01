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
  verificationStatus?: 'pending' | 'verified' | 'rejected';
  rejectionReason?: string;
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
    profileShareId: { type: String, unique: true },
    isVerified: { type: Boolean, default: false },
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationToken: String,
    emailVerificationTokenExpires: Date,
    verificationStatus: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
    rejectionReason: String,
    isBanned: { type: Boolean, default: false },
    resetPasswordToken: String,
    resetPasswordExpires: Date,
  },
  { timestamps: true }
);

// Generate unique profile share ID before saving
UserSchema.pre('save', async function (next) {
  if (!this.profileShareId) {
    let attempts = 0;
    const maxAttempts = 10;

    while (attempts < maxAttempts) {
      const timestamp = Date.now().toString(36);
      const random = Math.random().toString(36).substring(2, 8);
      const shareId = `${timestamp}${random}`.toUpperCase();

      // Check if this ID already exists
      const existingUser = await mongoose.model('User').findOne({ profileShareId: shareId });
      if (!existingUser) {
        this.profileShareId = shareId;
        break;
      }

      attempts++;
      // Add a small delay to ensure timestamp difference
      await new Promise((resolve) => setTimeout(resolve, 1));
    }

    if (!this.profileShareId) {
      throw new Error('Failed to generate unique profile share ID');
    }
  }
  next();
});

export default mongoose.model<IUser>('User', UserSchema);
