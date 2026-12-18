import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { AccountStatus } from '../types/hms.ts';

export interface IDoctor extends Document {
  userId: Types.ObjectId;
  fullName: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  departmentId: Types.ObjectId;
  specialization: string;
  qualification: string;
  experienceYears: number;
  consultationFee: number;
  biography: string;
  isAvailable: boolean;
  status: AccountStatus;
  roomNumber: string;
  createdAt: Date;
  updatedAt: Date;
}

const DoctorSchema = new Schema<IDoctor>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    fullName: { type: String, required: true, trim: true, maxlength: 120, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    avatarUrl: { type: String, trim: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    specialization: { type: String, required: true, trim: true, index: true },
    qualification: { type: String, required: true, trim: true },
    experienceYears: { type: Number, required: true, min: 0, max: 70 },
    consultationFee: { type: Number, required: true, min: 0 },
    biography: { type: String, required: true, trim: true, maxlength: 1200 },
    isAvailable: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'], default: 'ACTIVE', index: true },
    roomNumber: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

DoctorSchema.index({ departmentId: 1, isAvailable: 1, status: 1 });

export const DoctorModel =
  (mongoose.models.Doctor as mongoose.Model<IDoctor>) || mongoose.model<IDoctor>('Doctor', DoctorSchema);
