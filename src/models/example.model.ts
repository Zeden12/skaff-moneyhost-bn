import mongoose, { Schema, Document } from 'mongoose';

export interface IExample extends Document {
  name: string;
  createdAt: Date;
}

const ExampleSchema: Schema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model<IExample>('Example', ExampleSchema);
