import mongoose, { Schema, Document } from 'mongoose';

export interface ILog extends Document {
  _id: mongoose.Types.ObjectId;
  action: string;
  entity: 'deposit' | 'withdrawal' | 'user' | 'agent' | 'auth' | 'wallet' | 'system';
  entityId?: string;
  userId?: mongoose.Types.ObjectId | string;
  adminId?: mongoose.Types.ObjectId | string;
  agentId?: mongoose.Types.ObjectId | string;
  level: 'info' | 'warning' | 'error' | 'critical';
  message: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
  createdAt: Date;
  updatedAt: Date;
}

const LogSchema = new Schema(
  {
    action: {
      type: String,
      required: true,
      index: true,
    },
    entity: {
      type: String,
      required: true,
      enum: ['deposit', 'withdrawal', 'user', 'agent', 'auth', 'wallet', 'system'],
      index: true,
    },
    entityId: {
      type: String,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.Mixed,
      index: true,
    },
    adminId: {
      type: mongoose.Schema.Types.Mixed,
      index: true,
    },
    agentId: {
      type: mongoose.Schema.Types.Mixed,
      index: true,
    },
    level: {
      type: String,
      required: true,
      enum: ['info', 'warning', 'error', 'critical'],
      default: 'info',
      index: true,
    },
    message: {
      type: String,
      required: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    ipAddress: String,
    userAgent: String,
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
LogSchema.index({ entity: 1, timestamp: -1 });
LogSchema.index({ level: 1, timestamp: -1 });
LogSchema.index({ userId: 1, timestamp: -1 });
LogSchema.index({ action: 1, entity: 1, timestamp: -1 });

export default mongoose.model<ILog>('Log', LogSchema);
