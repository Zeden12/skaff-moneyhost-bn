import mongoose, { Schema, Document } from 'mongoose';

export interface ILog extends Document {
  _id: mongoose.Types.ObjectId;
  actionType: string;
  performedBy: {
    email: string;
    role: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY';
  };
  target: {
    email: string | null;
    role: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY';
    name: string | null;
  };
  message: string;
  details: Record<string, any> | string | null;
  timestamp: Date;
  createdAt: Date;
  updatedAt: Date;
}

const LogSchema = new Schema(
  {
    actionType: {
      type: String,
      required: true,
      index: true,
    },
    performedBy: {
      email: {
        type: String,
        required: true,
        index: true,
      },
      role: {
        type: String,
        required: true,
        enum: ['ADMIN', 'USER', 'AGENT', 'COMPANY'],
        index: true,
      },
    },
    target: {
      email: {
        type: String,
        default: null,
        index: true,
      },
      role: {
        type: String,
        required: true,
        enum: ['ADMIN', 'USER', 'AGENT', 'COMPANY'],
        index: true,
      },
      name: {
        type: String,
        default: null,
      },
    },
    message: {
      type: String,
      required: true,
    },
    details: {
      type: Schema.Types.Mixed,
      default: null,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Create compound indexes for better query performance
LogSchema.index({ actionType: 1, timestamp: -1 });
LogSchema.index({ 'performedBy.email': 1, timestamp: -1 });
LogSchema.index({ 'target.email': 1, timestamp: -1 });
LogSchema.index({ 'performedBy.role': 1, timestamp: -1 });
LogSchema.index({ 'target.role': 1, timestamp: -1 });
LogSchema.index({ timestamp: -1 });

export default mongoose.model<ILog>('Log', LogSchema);
