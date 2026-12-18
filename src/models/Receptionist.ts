import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { AccountStatus } from '../types/hms.ts';

export interface IReceptionist extends Document {
  userId: Types.ObjectId;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  shift: 'Morning' | 'Evening' | 'Night';
  deskLocation: string;
  status: AccountStatus;
  createdAt: Date;
  updatedAt: Date;
}

const ReceptionistSchema = new Schema<IReceptionist>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    employeeCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    avatarUrl: { type: String, trim: true },
    shift: { type: String, enum: ['Morning', 'Evening', 'Night'], required: true },
    deskLocation: { type: String, required: true, trim: true },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

export const ReceptionistModel =
  (mongoose.models.Receptionist as mongoose.Model<IReceptionist>) ||
  mongoose.model<IReceptionist>('Receptionist', ReceptionistSchema);
