import mongoose, { Schema, type Document } from 'mongoose';

export interface ISystemSettings extends Document {
  key: string;
  hospitalName: string;
  hospitalTagline: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  currencySymbol: string;
  taxRatePercent: number;
  defaultSlotMinutes: number;
  allowPatientSelfBooking: boolean;
  enableAiNoteSummary: boolean;
  activeBranchName: string;
  updatedAt: Date;
}

const SystemSettingsSchema = new Schema<ISystemSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    hospitalName: { type: String, required: true },
    hospitalTagline: { type: String, required: true },
    contactEmail: { type: String, required: true },
    contactPhone: { type: String, required: true },
    address: { type: String, required: true },
    currencySymbol: { type: String, default: '$' },
    taxRatePercent: { type: Number, default: 5 },
    defaultSlotMinutes: { type: Number, default: 30 },
    allowPatientSelfBooking: { type: Boolean, default: true },
    enableAiNoteSummary: { type: Boolean, default: true },
    activeBranchName: { type: String, default: 'Main Metropolitan Campus' },
  },
  { timestamps: true }
);

export const SystemSettingsModel =
  (mongoose.models.SystemSettings as mongoose.Model<ISystemSettings>) ||
  mongoose.model<ISystemSettings>('SystemSettings', SystemSettingsSchema);
