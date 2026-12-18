import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { VitalsRecord } from '../types/hms.ts';

export interface IMedicalRecord extends Document {
  recordCode: string;
  appointmentId?: Types.ObjectId;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  chiefComplaint: string;
  clinicalNotes: string;
  assessment: string;
  treatmentPlan: string;
  vitals: VitalsRecord;
  aiSummary?: {
    summary: string;
    keyPoints: string[];
    followUpItems: string[];
    disclaimer: string;
    generatedAt: string;
  };
  recordedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const MedicalRecordSchema = new Schema<IMedicalRecord>(
  {
    recordCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    chiefComplaint: { type: String, required: true, trim: true },
    clinicalNotes: { type: String, required: true, trim: true },
    assessment: { type: String, required: true, trim: true },
    treatmentPlan: { type: String, required: true, trim: true },
    vitals: {
      bloodPressure: { type: String },
      heartRateBpm: { type: Number },
      temperatureC: { type: Number },
      spo2Percent: { type: Number },
      weightKg: { type: Number },
    },
    aiSummary: {
      summary: { type: String },
      keyPoints: { type: [String] },
      followUpItems: { type: [String] },
      disclaimer: { type: String },
      generatedAt: { type: String },
    },
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const MedicalRecordModel =
  (mongoose.models.MedicalRecord as mongoose.Model<IMedicalRecord>) ||
  mongoose.model<IMedicalRecord>('MedicalRecord', MedicalRecordSchema);
