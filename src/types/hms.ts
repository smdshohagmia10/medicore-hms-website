export const UserRole = {
  ADMIN: 'ADMIN',
  DOCTOR: 'DOCTOR',
  PATIENT: 'PATIENT',
  RECEPTIONIST: 'RECEPTIONIST',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const AccountStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const;
export type AccountStatus = (typeof AccountStatus)[keyof typeof AccountStatus];

export const AppointmentStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  CHECKED_IN: 'CHECKED_IN',
  COMPLETED: 'COMPLETED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
} as const;
export type AppointmentStatus = (typeof AppointmentStatus)[keyof typeof AppointmentStatus];

export const PaymentStatus = {
  PAID: 'PAID',
  PENDING: 'PENDING',
  REFUNDED: 'REFUNDED',
  VOID: 'VOID',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const PaymentMethod = {
  CARD: 'CARD',
  CASH: 'CASH',
  INSURANCE: 'INSURANCE',
  BANK_TRANSFER: 'BANK_TRANSFER',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export interface UserDTO {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentDTO {
  id: string;
  name: string;
  code: string;
  description: string;
  headDoctorName?: string;
  floorLocation: string;
  phoneExtension: string;
  isActive: boolean;
  doctorCount?: number;
  createdAt: string;
}

export interface DoctorDTO {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  departmentId: string;
  departmentName?: string;
  specialization: string;
  qualification: string;
  experienceYears: number;
  consultationFee: number;
  biography: string;
  isAvailable: boolean;
  status: AccountStatus;
  roomNumber: string;
  createdAt: string;
}

export interface DoctorScheduleSlot {
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  dayName: string;
  isWorking: boolean;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  slotDurationMinutes: number;
  breakStart?: string;
  breakEnd?: string;
}

export interface DoctorScheduleDTO {
  id: string;
  doctorId: string;
  weeklySlots: DoctorScheduleSlot[];
  updatedAt: string;
}

export interface PatientDTO {
  id: string;
  patientCode: string;
  userId?: string;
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
  assignedDoctorId?: string;
  createdAt: string;
}

export interface ReceptionistDTO {
  id: string;
  userId: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  shift: 'Morning' | 'Evening' | 'Night';
  deskLocation: string;
  status: AccountStatus;
  createdAt: string;
}

export interface AppointmentDTO {
  id: string;
  appointmentCode: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  doctorId: string;
  doctorName: string;
  departmentId: string;
  departmentName: string;
  appointmentDate: string; // YYYY-MM-DD
  timeSlot: string; // e.g. "09:30"
  status: AppointmentStatus;
  visitType: 'Consultation' | 'Follow-Up' | 'Emergency' | 'Procedure';
  reason: string;
  notes?: string;
  consultationFee: number;
  queueNumber?: number;
  checkedInAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MedicationItem {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface PrescriptionDTO {
  id: string;
  prescriptionCode: string;
  appointmentId?: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  doctorId: string;
  doctorName: string;
  diagnosis: string;
  medications: MedicationItem[];
  clinicalAdvice: string;
  followUpDate?: string;
  issuedAt: string;
  createdAt: string;
}

export interface VitalsRecord {
  bloodPressure?: string;
  heartRateBpm?: number;
  temperatureC?: number;
  spo2Percent?: number;
  weightKg?: number;
}

export interface MedicalRecordDTO {
  id: string;
  recordCode: string;
  appointmentId?: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  doctorId: string;
  doctorName: string;
  departmentName: string;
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
  recordedAt: string;
  createdAt: string;
}

export interface PaymentDTO {
  id: string;
  invoiceNumber: string;
  appointmentId?: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  serviceDescription: string;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  paidAt?: string;
  createdAt: string;
}

export interface HospitalServiceDTO {
  id: string;
  code: string;
  name: string;
  category: 'Consultation' | 'Diagnostic' | 'Procedure' | 'Laboratory' | 'Emergency';
  departmentId: string;
  departmentName: string;
  basePrice: number;
  durationMinutes: number;
  isActive: boolean;
}

export interface NotificationDTO {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: 'Appointment' | 'Billing' | 'Clinical' | 'System';
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogDTO {
  id: string;
  actorUserId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface SystemSettingsDTO {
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
}

export interface DashboardOverviewDTO {
  role: UserRole;
  dbMode: 'mongodb' | 'local-store';
  kpis: {
    totalPatients: number;
    totalDoctors: number;
    totalAppointments: number;
    todayAppointments: number;
    pendingAppointments: number;
    availableDoctors: number;
    monthlyRevenue: number;
    checkedInCount: number;
  };
  patientGrowth: Array<{ month: string; patients: number; visits: number }>;
  appointmentAnalytics: Array<{ status: string; count: number }>;
  revenueAnalytics: Array<{ month: string; revenue: number; collected: number }>;
  departmentVolume: Array<{ department: string; appointments: number }>;
  recentAppointments: AppointmentDTO[];
  recentActivities: AuditLogDTO[];
}
