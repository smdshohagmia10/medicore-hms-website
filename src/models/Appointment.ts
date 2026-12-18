import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { AppointmentStatus } from '../types/hms.ts';

export interface IAppointment extends Document {
  appointmentCode: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  departmentId: Types.ObjectId;
  appointmentDate: string;
  timeSlot: string;
  status: AppointmentStatus;
  visitType: 'Consultation' | 'Follow-Up' | 'Emergency' | 'Procedure';
  reason: string;
  notes?: string;
  consultationFee: number;
  queueNumber?: number;
  checkedInAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AppointmentSchema = new Schema<IAppointment>(
  {
    appointmentCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    appointmentDate: { type: String, required: true, index: true },
    timeSlot: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'CHECKED_IN', 'COMPLETED', 'REJECTED', 'CANCELLED'],
      default: 'PENDING',
      index: true,
    },
    visitType: {
      type: String,
      enum: ['Consultation', 'Follow-Up', 'Emergency', 'Procedure'],
      default: 'Consultation',
    },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    notes: { type: String, trim: true, maxlength: 500 },
    consultationFee: { type: Number, required: true, min: 0 },
    queueNumber: { type: Number },
    checkedInAt: { type: Date },
  },
  { timestamps: true }
);

// Prevent double-booking the same doctor on the same date and time slot while active
AppointmentSchema.index(
  { doctorId: 1, appointmentDate: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['PENDING', 'APPROVED', 'CHECKED_IN'] },
    },
  }
);

export const AppointmentModel =
  (mongoose.models.Appointment as mongoose.Model<IAppointment>) ||
  mongoose.model<IAppointment>('Appointment', AppointmentSchema);
