import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { MedicationItem } from '../types/hms.ts';

export interface IPrescription extends Document {
  prescriptionCode: string;
  appointmentId?: Types.ObjectId;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  diagnosis: string;
  medications: MedicationItem[];
  clinicalAdvice: string;
  followUpDate?: string;
  issuedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const MedicationSubSchema = new Schema<MedicationItem>(
  {
    name: { type: String, required: true, trim: true },
    dosage: { type: String, required: true, trim: true },
    frequency: { type: String, required: true, trim: true },
    duration: { type: String, required: true, trim: true },
    instructions: { type: String, trim: true },
  },
  { _id: false }
);

const PrescriptionSchema = new Schema<IPrescription>(
  {
    prescriptionCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    diagnosis: { type: String, required: true, trim: true },
    medications: { type: [MedicationSubSchema], required: true },
    clinicalAdvice: { type: String, required: true, trim: true },
    followUpDate: { type: String },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const PrescriptionModel =
  (mongoose.models.Prescription as mongoose.Model<IPrescription>) ||
  mongoose.model<IPrescription>('Prescription', PrescriptionSchema);
