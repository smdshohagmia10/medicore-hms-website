import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IHospitalService extends Document {
  code: string;
  name: string;
  category: 'Consultation' | 'Diagnostic' | 'Procedure' | 'Laboratory' | 'Emergency';
  departmentId: Types.ObjectId;
  basePrice: number;
  durationMinutes: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const HospitalServiceSchema = new Schema<IHospitalService>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Consultation', 'Diagnostic', 'Procedure', 'Laboratory', 'Emergency'],
      required: true,
    },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    basePrice: { type: Number, required: true, min: 0 },
    durationMinutes: { type: Number, required: true, min: 5 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const HospitalServiceModel =
  (mongoose.models.HospitalService as mongoose.Model<IHospitalService>) ||
  mongoose.model<IHospitalService>('HospitalService', HospitalServiceSchema);
