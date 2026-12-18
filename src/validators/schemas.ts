import { z } from 'zod';

const safeString = (min = 1, max = 500) =>
  z.string().trim().min(min).max(max);

export const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(128),
});

export const registerPatientSchema = z.object({
  fullName: safeString(2, 120),
  email: z.string().trim().email().max(160),
  phone: safeString(6, 30),
  password: z.string().min(8).max(128),
  dateOfBirth: safeString(4, 20),
  gender: z.enum(['Male', 'Female', 'Other']),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']).default('Unknown'),
  address: safeString(2, 240),
  emergencyContactName: safeString(2, 120),
  emergencyContactPhone: safeString(6, 30),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export const updateProfileSchema = z.object({
  fullName: safeString(2, 120),
  phone: safeString(6, 30),
});

export const departmentSchema = z.object({
  name: safeString(2, 100),
  code: safeString(2, 16).toUpperCase(),
  description: safeString(4, 500),
  headDoctorName: z.string().trim().max(120).optional().default(''),
  floorLocation: safeString(2, 80),
  phoneExtension: safeString(2, 20),
  isActive: z.boolean().default(true),
});

export const doctorSchema = z.object({
  fullName: safeString(2, 120),
  email: z.string().trim().email().max(160),
  phone: safeString(6, 30),
  password: z.string().min(8).max(128).optional(),
  departmentId: safeString(1, 80),
  specialization: safeString(2, 120),
  qualification: safeString(2, 160),
  experienceYears: z.coerce.number().int().min(0).max(70),
  consultationFee: z.coerce.number().min(0).max(100000),
  biography: safeString(5, 1200),
  roomNumber: safeString(1, 40),
  isAvailable: z.boolean().default(true),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).default('ACTIVE'),
  avatarUrl: z.string().trim().max(300).optional(),
});

export const doctorUpdateSchema = doctorSchema.partial().omit({ password: true });

export const scheduleSchema = z.object({
  weeklySlots: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        dayName: safeString(3, 20),
        isWorking: z.boolean(),
        startTime: z.string().regex(/^\d{2}:\d{2}$/),
        endTime: z.string().regex(/^\d{2}:\d{2}$/),
        slotDurationMinutes: z.number().int().min(10).max(120),
        breakStart: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal('')),
        breakEnd: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal('')),
      })
    )
    .length(7),
});

export const patientSchema = z.object({
  fullName: safeString(2, 120),
  email: z.string().trim().email().max(160),
  phone: safeString(6, 30),
  password: z.string().min(8).max(128).optional(),
  dateOfBirth: safeString(4, 20),
  gender: z.enum(['Male', 'Female', 'Other']),
  address: safeString(2, 240),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']).default('Unknown'),
  allergies: z.string().trim().max(300).default('None reported'),
  emergencyContactName: safeString(2, 120),
  emergencyContactPhone: safeString(6, 30),
  medicalHistorySummary: z.string().trim().max(1500).default('No prior chronic conditions recorded.'),
  assignedDoctorId: z.string().trim().max(80).optional(),
});

export const patientUpdateSchema = patientSchema.partial().omit({ password: true });

export const receptionistSchema = z.object({
  fullName: safeString(2, 120),
  email: z.string().trim().email().max(160),
  phone: safeString(6, 30),
  password: z.string().min(8).max(128).optional(),
  shift: z.enum(['Morning', 'Evening', 'Night']),
  deskLocation: safeString(2, 100),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).default('ACTIVE'),
});

export const appointmentCreateSchema = z.object({
  patientId: safeString(1, 80),
  doctorId: safeString(1, 80),
  departmentId: safeString(1, 80),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/),
  visitType: z.enum(['Consultation', 'Follow-Up', 'Emergency', 'Procedure']).default('Consultation'),
  reason: safeString(3, 500),
  notes: z.string().trim().max(500).optional(),
});

export const appointmentStatusSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'CHECKED_IN', 'COMPLETED', 'REJECTED', 'CANCELLED']),
  notes: z.string().trim().max(500).optional(),
});

export const appointmentRescheduleSchema = z.object({
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/),
  reason: z.string().trim().max(300).optional(),
});

export const medicalRecordCreateSchema = z.object({
  patientId: safeString(1, 80),
  appointmentId: z.string().trim().max(80).optional(),
  chiefComplaint: safeString(2, 300),
  clinicalNotes: safeString(5, 4000),
  assessment: safeString(2, 1000),
  treatmentPlan: safeString(2, 1500),
  vitals: z
    .object({
      bloodPressure: z.string().trim().max(20).optional(),
      heartRateBpm: z.coerce.number().min(20).max(260).optional(),
      temperatureC: z.coerce.number().min(30).max(45).optional(),
      spo2Percent: z.coerce.number().min(50).max(100).optional(),
      weightKg: z.coerce.number().min(1).max(400).optional(),
    })
    .default({}),
});

export const prescriptionCreateSchema = z.object({
  patientId: safeString(1, 80),
  appointmentId: z.string().trim().max(80).optional(),
  diagnosis: safeString(2, 300),
  medications: z
    .array(
      z.object({
        name: safeString(2, 120),
        dosage: safeString(1, 60),
        frequency: safeString(1, 80),
        duration: safeString(1, 60),
        instructions: z.string().trim().max(200).optional(),
      })
    )
    .min(1)
    .max(20),
  clinicalAdvice: safeString(2, 1000),
  followUpDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
});

export const paymentCreateSchema = z.object({
  patientId: safeString(1, 80),
  appointmentId: z.string().trim().max(80).optional(),
  serviceDescription: safeString(2, 240),
  amount: z.coerce.number().min(0).max(1000000),
  method: z.enum(['CARD', 'CASH', 'INSURANCE', 'BANK_TRANSFER']),
  status: z.enum(['PAID', 'PENDING', 'REFUNDED', 'VOID']).default('PAID'),
});

export const serviceSchema = z.object({
  code: safeString(2, 20).toUpperCase(),
  name: safeString(2, 120),
  category: z.enum(['Consultation', 'Diagnostic', 'Procedure', 'Laboratory', 'Emergency']),
  departmentId: safeString(1, 80),
  basePrice: z.coerce.number().min(0).max(1000000),
  durationMinutes: z.coerce.number().int().min(5).max(480),
  isActive: z.boolean().default(true),
});

export const systemSettingsSchema = z.object({
  hospitalName: safeString(2, 120),
  hospitalTagline: safeString(2, 200),
  contactEmail: z.string().trim().email().max(160),
  contactPhone: safeString(5, 30),
  address: safeString(4, 240),
  currencySymbol: safeString(1, 6),
  taxRatePercent: z.coerce.number().min(0).max(40),
  defaultSlotMinutes: z.coerce.number().int().min(10).max(120),
  allowPatientSelfBooking: z.boolean(),
  enableAiNoteSummary: z.boolean(),
  activeBranchName: safeString(2, 120),
});

export const aiSummarizeSchema = z.object({
  chiefComplaint: z.string().trim().max(500).optional(),
  clinicalNotes: safeString(10, 5000),
  assessment: z.string().trim().max(1500).optional(),
  treatmentPlan: z.string().trim().max(1500).optional(),
});
