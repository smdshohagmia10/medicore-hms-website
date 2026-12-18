import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IPatient extends Document {
  patientCode: string;
  userId?: Types.ObjectId;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  address: string;
  bloodGroup: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';
  allergies: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  medicalHistorySummary: string;
  registrationDate: string;
  assignedDoctorId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PatientSchema = new Schema<IPatient>(
  {
    patientCode: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    fullName: { type: String, required: true, trim: true, maxlength: 120, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    dateOfBirth: { type: String, required: true },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true },
    address: { type: String, required: true, trim: true },
    bloodGroup: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'],
      default: 'Unknown',
    },
    allergies: { type: String, default: 'None reported', trim: true },
    emergencyContactName: { type: String, required: true, trim: true },
    emergencyContactPhone: { type: String, required: true, trim: true },
    medicalHistorySummary: { type: String, default: 'No prior chronic conditions recorded.', trim: true },
    registrationDate: { type: String, required: true },
    assignedDoctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', index: true },
  },
  { timestamps: true }
);

export const PatientModel =
  (mongoose.models.Patient as mongoose.Model<IPatient>) ||
  mongoose.model<IPatient>('Patient', PatientSchema);
