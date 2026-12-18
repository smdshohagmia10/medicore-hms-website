import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { PaymentMethod, PaymentStatus } from '../types/hms.ts';

export interface IPayment extends Document {
  invoiceNumber: string;
  appointmentId?: Types.ObjectId;
  patientId: Types.ObjectId;
  serviceDescription: string;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    invoiceNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    serviceDescription: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    taxAmount: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    method: {
      type: String,
      enum: ['CARD', 'CASH', 'INSURANCE', 'BANK_TRANSFER'],
      required: true,
    },
    status: {
      type: String,
      enum: ['PAID', 'PENDING', 'REFUNDED', 'VOID'],
      default: 'PAID',
      index: true,
    },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

export const PaymentModel =
  (mongoose.models.Payment as mongoose.Model<IPayment>) ||
  mongoose.model<IPayment>('Payment', PaymentSchema);
