import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { DoctorScheduleSlot } from '../types/hms.ts';

export interface IDoctorSchedule extends Document {
  doctorId: Types.ObjectId;
  weeklySlots: DoctorScheduleSlot[];
  createdAt: Date;
  updatedAt: Date;
}

const SlotSubSchema = new Schema<DoctorScheduleSlot>(
  {
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    dayName: { type: String, required: true },
    isWorking: { type: Boolean, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    slotDurationMinutes: { type: Number, required: true, min: 10, max: 120 },
    breakStart: { type: String },
    breakEnd: { type: String },
  },
  { _id: false }
);

const DoctorScheduleSchema = new Schema<IDoctorSchedule>(
  {
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, unique: true, index: true },
    weeklySlots: { type: [SlotSubSchema], required: true },
  },
  { timestamps: true }
);

export const DoctorScheduleModel =
  (mongoose.models.DoctorSchedule as mongoose.Model<IDoctorSchedule>) ||
  mongoose.model<IDoctorSchedule>('DoctorSchedule', DoctorScheduleSchema);
