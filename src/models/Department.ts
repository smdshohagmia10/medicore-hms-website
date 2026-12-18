import mongoose, { Schema, type Document } from 'mongoose';

export interface IDepartment extends Document {
  name: string;
  code: string;
  description: string;
  headDoctorName?: string;
  floorLocation: string;
  phoneExtension: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DepartmentSchema = new Schema<IDepartment>(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 16 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    headDoctorName: { type: String, trim: true, maxlength: 120 },
    floorLocation: { type: String, required: true, trim: true, maxlength: 80 },
    phoneExtension: { type: String, required: true, trim: true, maxlength: 20 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const DepartmentModel =
  (mongoose.models.Department as mongoose.Model<IDepartment>) ||
  mongoose.model<IDepartment>('Department', DepartmentSchema);
