import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDatabase, getDatabaseMode } from '../lib/db.ts';
import { hashPassword, verifyPassword } from '../lib/security.ts';
import {
  AppointmentModel,
  AuditLogModel,
  DepartmentModel,
  DoctorModel,
  DoctorScheduleModel,
  HospitalServiceModel,
  MedicalRecordModel,
  NotificationModel,
  PatientModel,
  PaymentModel,
  PrescriptionModel,
  ReceptionistModel,
  SystemSettingsModel,
  UserModel,
} from '../models/index.ts';
import type {
  AccountStatus,
  AppointmentDTO,
  AppointmentStatus,
  AuditLogDTO,
  DashboardOverviewDTO,
  DepartmentDTO,
  DoctorDTO,
  DoctorScheduleDTO,
  DoctorScheduleSlot,
  HospitalServiceDTO,
  MedicalRecordDTO,
  NotificationDTO,
  PatientDTO,
  PaymentDTO,
  PaymentStatus,
  PrescriptionDTO,
  ReceptionistDTO,
  SystemSettingsDTO,
  UserDTO,
  UserRole,
} from '../types/hms.ts';
import {
  buildDefaultWeeklySlots,
  createInitialSeedState,
  type LocalDatabaseState,
  type StoredUser,
} from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'medicore.json');

let memoryStore: LocalDatabaseState | null = null;
let initialized = false;

function toPublicUser(u: StoredUser | { _id?: unknown; id?: string; fullName: string; email: string; phone: string; role: UserRole; status: AccountStatus; avatarUrl?: string; createdAt: Date | string; updatedAt: Date | string }): UserDTO {
  const id = u.id ?? ('_id' in u && u._id !== undefined ? String(u._id) : '');
  return {
    id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    avatarUrl: u.avatarUrl,
    createdAt: typeof u.createdAt === 'string' ? u.createdAt : u.createdAt.toISOString(),
    updatedAt: typeof u.updatedAt === 'string' ? u.updatedAt : u.updatedAt.toISOString(),
  };
}

function loadLocalStore(): LocalDatabaseState {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as LocalDatabaseState;
      if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
        memoryStore = parsed;
        return memoryStore;
      }
    }
  } catch (err) {
    console.warn('[MediCore Store] Failed to read local store, re-seeding:', err instanceof Error ? err.message : err);
  }
  memoryStore = createInitialSeedState();
  persistLocalStore();
  return memoryStore;
}

function persistLocalStore(): void {
  if (!memoryStore) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(memoryStore, null, 2), 'utf8');
  } catch (err) {
    console.warn('[MediCore Store] Failed to persist local store:', err instanceof Error ? err.message : err);
  }
}

async function seedMongoIfEmpty(): Promise<void> {
  const existingCount = await UserModel.countDocuments();
  if (existingCount > 0) return;

  const seed = createInitialSeedState();
  const idMap = new Map<string, string>();

  const deptDocs = await DepartmentModel.insertMany(
    seed.departments.map((d) => ({
      name: d.name,
      code: d.code,
      description: d.description,
      headDoctorName: d.headDoctorName,
      floorLocation: d.floorLocation,
      phoneExtension: d.phoneExtension,
      isActive: d.isActive,
    }))
  );
  seed.departments.forEach((d, idx) => idMap.set(d.id, String(deptDocs[idx]._id)));

  const userDocs = await UserModel.insertMany(
    seed.users.map((u) => ({
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      passwordHash: u.passwordHash,
      role: u.role,
      status: u.status,
      avatarUrl: u.avatarUrl,
    }))
  );
  seed.users.forEach((u, idx) => idMap.set(u.id, String(userDocs[idx]._id)));

  const docDocs = await DoctorModel.insertMany(
    seed.doctors.map((d) => ({
      userId: idMap.get(d.userId),
      fullName: d.fullName,
      email: d.email,
      phone: d.phone,
      avatarUrl: d.avatarUrl,
      departmentId: idMap.get(d.departmentId),
      specialization: d.specialization,
      qualification: d.qualification,
      experienceYears: d.experienceYears,
      consultationFee: d.consultationFee,
      biography: d.biography,
      isAvailable: d.isAvailable,
      status: d.status,
      roomNumber: d.roomNumber,
    }))
  );
  seed.doctors.forEach((d, idx) => idMap.set(d.id, String(docDocs[idx]._id)));

  await DoctorScheduleModel.insertMany(
    seed.schedules.map((s) => ({
      doctorId: idMap.get(s.doctorId),
      weeklySlots: s.weeklySlots,
    }))
  );

  const patDocs = await PatientModel.insertMany(
    seed.patients.map((p) => ({
      patientCode: p.patientCode,
      userId: p.userId ? idMap.get(p.userId) : undefined,
      fullName: p.fullName,
      email: p.email,
      phone: p.phone,
      dateOfBirth: p.dateOfBirth,
      gender: p.gender,
      address: p.address,
      bloodGroup: p.bloodGroup,
      allergies: p.allergies,
      emergencyContactName: p.emergencyContactName,
      emergencyContactPhone: p.emergencyContactPhone,
      medicalHistorySummary: p.medicalHistorySummary,
      registrationDate: p.registrationDate,
      assignedDoctorId: p.assignedDoctorId ? idMap.get(p.assignedDoctorId) : undefined,
    }))
  );
  seed.patients.forEach((p, idx) => idMap.set(p.id, String(patDocs[idx]._id)));

  await ReceptionistModel.insertMany(
    seed.receptionists.map((r) => ({
      userId: idMap.get(r.userId),
      employeeCode: r.employeeCode,
      fullName: r.fullName,
      email: r.email,
      phone: r.phone,
      avatarUrl: r.avatarUrl,
      shift: r.shift,
      deskLocation: r.deskLocation,
      status: r.status,
    }))
  );

  const aptDocs = await AppointmentModel.insertMany(
    seed.appointments.map((a) => ({
      appointmentCode: a.appointmentCode,
      patientId: idMap.get(a.patientId),
      doctorId: idMap.get(a.doctorId),
      departmentId: idMap.get(a.departmentId),
      appointmentDate: a.appointmentDate,
      timeSlot: a.timeSlot,
      status: a.status,
      visitType: a.visitType,
      reason: a.reason,
      consultationFee: a.consultationFee,
      queueNumber: a.queueNumber,
      checkedInAt: a.checkedInAt ? new Date(a.checkedInAt) : undefined,
    }))
  );
  seed.appointments.forEach((a, idx) => idMap.set(a.id, String(aptDocs[idx]._id)));

  await MedicalRecordModel.insertMany(
    seed.medicalRecords.map((m) => ({
      recordCode: m.recordCode,
      appointmentId: m.appointmentId ? idMap.get(m.appointmentId) : undefined,
      patientId: idMap.get(m.patientId),
      doctorId: idMap.get(m.doctorId),
      chiefComplaint: m.chiefComplaint,
      clinicalNotes: m.clinicalNotes,
      assessment: m.assessment,
      treatmentPlan: m.treatmentPlan,
      vitals: m.vitals,
      recordedAt: new Date(m.recordedAt),
    }))
  );

  await PrescriptionModel.insertMany(
    seed.prescriptions.map((rx) => ({
      prescriptionCode: rx.prescriptionCode,
      appointmentId: rx.appointmentId ? idMap.get(rx.appointmentId) : undefined,
      patientId: idMap.get(rx.patientId),
      doctorId: idMap.get(rx.doctorId),
      diagnosis: rx.diagnosis,
      medications: rx.medications,
      clinicalAdvice: rx.clinicalAdvice,
      followUpDate: rx.followUpDate,
      issuedAt: new Date(rx.issuedAt),
    }))
  );

  await PaymentModel.insertMany(
    seed.payments.map((pay) => ({
      invoiceNumber: pay.invoiceNumber,
      appointmentId: pay.appointmentId ? idMap.get(pay.appointmentId) : undefined,
      patientId: idMap.get(pay.patientId),
      serviceDescription: pay.serviceDescription,
      amount: pay.amount,
      taxAmount: pay.taxAmount,
      totalAmount: pay.totalAmount,
      method: pay.method,
      status: pay.status,
      paidAt: pay.paidAt ? new Date(pay.paidAt) : undefined,
    }))
  );

  await HospitalServiceModel.insertMany(
    seed.services.map((s) => ({
      code: s.code,
      name: s.name,
      category: s.category,
      departmentId: idMap.get(s.departmentId),
      basePrice: s.basePrice,
      durationMinutes: s.durationMinutes,
      isActive: s.isActive,
    }))
  );

  await NotificationModel.insertMany(
    seed.notifications.map((n) => ({
      userId: idMap.get(n.userId),
      title: n.title,
      message: n.message,
      category: n.category,
      isRead: n.isRead,
    }))
  );

  await AuditLogModel.insertMany(
    seed.auditLogs.map((l) => ({
      actorUserId: idMap.get(l.actorUserId) || l.actorUserId,
      actorName: l.actorName,
      actorRole: l.actorRole,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      summary: l.summary,
    }))
  );

  await SystemSettingsModel.create({ key: 'default', ...seed.settings });
}

async function ensureMongoCollectionsAndIndexes(): Promise<void> {
  const models = [
    DepartmentModel,
    UserModel,
    DoctorModel,
    DoctorScheduleModel,
    PatientModel,
    ReceptionistModel,
    AppointmentModel,
    MedicalRecordModel,
    PrescriptionModel,
    PaymentModel,
    HospitalServiceModel,
    NotificationModel,
    AuditLogModel,
    SystemSettingsModel,
  ];
  await Promise.all(
    models.map(async (model) => {
      await model.createCollection().catch(() => undefined);
      await model.createIndexes();
    })
  );
}

export async function initializeRepository(): Promise<void> {
  if (initialized) return;
  const mongoOk = await connectDatabase();
  if (mongoOk) {
    await ensureMongoCollectionsAndIndexes();
    await seedMongoIfEmpty();
  } else {
    loadLocalStore();
  }
  initialized = true;
}

function isMongo(): boolean {
  return getDatabaseMode() === 'mongodb';
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function computeTimeSlots(
  slotConfig: DoctorScheduleSlot,
  bookedSlots: Set<string>
): Array<{ time: string; available: boolean }> {
  if (!slotConfig.isWorking) return [];
  const start = parseMinutes(slotConfig.startTime);
  const end = parseMinutes(slotConfig.endTime);
  const step = slotConfig.slotDurationMinutes || 30;
  const breakStart = slotConfig.breakStart ? parseMinutes(slotConfig.breakStart) : null;
  const breakEnd = slotConfig.breakEnd ? parseMinutes(slotConfig.breakEnd) : null;

  const result: Array<{ time: string; available: boolean }> = [];
  for (let t = start; t + step <= end; t += step) {
    if (breakStart !== null && breakEnd !== null && t >= breakStart && t < breakEnd) {
      continue;
    }
    const label = formatMinutes(t);
    result.push({
      time: label,
      available: !bookedSlots.has(label),
    });
  }
  return result;
}

export class RepositoryError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function recordAudit(entry: Omit<AuditLogDTO, 'id' | 'createdAt'>): Promise<void> {
  if (isMongo()) {
    await AuditLogModel.create(entry);
    return;
  }
  const db = loadLocalStore();
  db.auditLogs.unshift({
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    ...entry,
    createdAt: new Date().toISOString(),
  });
  db.auditLogs = db.auditLogs.slice(0, 250);
  persistLocalStore();
}

export async function pushNotification(entry: Omit<NotificationDTO, 'id' | 'createdAt' | 'isRead'>): Promise<void> {
  if (isMongo()) {
    await NotificationModel.create({ ...entry, isRead: false });
    return;
  }
  const db = loadLocalStore();
  db.notifications.unshift({
    id: `not-${crypto.randomUUID().slice(0, 8)}`,
    ...entry,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  persistLocalStore();
}

// ---------- AUTH & USERS ----------

export async function authenticateUser(email: string, password: string): Promise<UserDTO | null> {
  const normalized = email.trim().toLowerCase();
  if (isMongo()) {
    const doc = await UserModel.findOne({ email: normalized }).lean();
    if (!doc || !verifyPassword(password, doc.passwordHash)) return null;
    if (doc.status !== 'ACTIVE') {
      throw new RepositoryError(403, 'Account is currently inactive or suspended. Contact administrator.');
    }
    return toPublicUser(doc);
  }
  const db = loadLocalStore();
  const user = db.users.find((u) => u.email.toLowerCase() === normalized);
  if (!user || !verifyPassword(password, user.passwordHash)) return null;
  if (user.status !== 'ACTIVE') {
    throw new RepositoryError(403, 'Account is currently inactive or suspended. Contact administrator.');
  }
  return toPublicUser(user);
}

export async function findUserById(userId: string): Promise<UserDTO | null> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(userId)) return null;
    const doc = await UserModel.findById(userId).lean();
    return doc ? toPublicUser(doc) : null;
  }
  const db = loadLocalStore();
  const user = db.users.find((u) => u.id === userId);
  return user ? toPublicUser(user) : null;
}

export async function registerPatientUser(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup: PatientDTO['bloodGroup'];
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}): Promise<{ user: UserDTO; patient: PatientDTO }> {
  const normalized = input.email.trim().toLowerCase();
  const passwordHash = hashPassword(input.password);
  const today = new Date().toISOString().slice(0, 10);

  if (isMongo()) {
    const exists = await UserModel.findOne({ email: normalized });
    if (exists) throw new RepositoryError(409, 'An account with this email already exists.');
    const count = await PatientModel.countDocuments();
    const patientCode = `MC-2026-${String(101 + count).padStart(4, '0')}-${crypto.randomInt(10, 99)}`;

    const userDoc = await UserModel.create({
      fullName: input.fullName,
      email: normalized,
      phone: input.phone,
      passwordHash,
      role: 'PATIENT',
      status: 'ACTIVE',
    });

    const patDoc = await PatientModel.create({
      patientCode,
      userId: userDoc._id,
      fullName: input.fullName,
      email: normalized,
      phone: input.phone,
      dateOfBirth: input.dateOfBirth,
      gender: input.gender,
      address: input.address,
      bloodGroup: input.bloodGroup,
      allergies: 'None reported',
      emergencyContactName: input.emergencyContactName,
      emergencyContactPhone: input.emergencyContactPhone,
      medicalHistorySummary: 'Self-registered patient profile.',
      registrationDate: today,
    });

    return {
      user: toPublicUser(userDoc),
      patient: {
        id: String(patDoc._id),
        patientCode: patDoc.patientCode,
        userId: String(userDoc._id),
        fullName: patDoc.fullName,
        email: patDoc.email,
        phone: patDoc.phone,
        dateOfBirth: patDoc.dateOfBirth,
        gender: patDoc.gender,
        address: patDoc.address,
        bloodGroup: patDoc.bloodGroup,
        allergies: patDoc.allergies,
        emergencyContactName: patDoc.emergencyContactName,
        emergencyContactPhone: patDoc.emergencyContactPhone,
        medicalHistorySummary: patDoc.medicalHistorySummary,
        registrationDate: patDoc.registrationDate,
        createdAt: patDoc.createdAt.toISOString(),
      },
    };
  }

  const db = loadLocalStore();
  if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
    throw new RepositoryError(409, 'An account with this email already exists.');
  }
  const now = new Date().toISOString();
  const userId = `usr-pat-${crypto.randomUUID().slice(0, 8)}`;
  const newUser: StoredUser = {
    id: userId,
    fullName: input.fullName,
    email: normalized,
    phone: input.phone,
    role: 'PATIENT',
    status: 'ACTIVE',
    passwordHash,
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(newUser);
  db.counters.patient = (db.counters.patient || 100) + 1;
  const patient: PatientDTO = {
    id: `pat-${crypto.randomUUID().slice(0, 8)}`,
    patientCode: `MC-2026-${String(db.counters.patient).padStart(4, '0')}`,
    userId,
    fullName: input.fullName,
    email: normalized,
    phone: input.phone,
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    address: input.address,
    bloodGroup: input.bloodGroup,
    allergies: 'None reported',
    emergencyContactName: input.emergencyContactName,
    emergencyContactPhone: input.emergencyContactPhone,
    medicalHistorySummary: 'Self-registered patient profile.',
    registrationDate: today,
    createdAt: now,
  };
  db.patients.unshift(patient);
  persistLocalStore();
  return { user: toPublicUser(newUser), patient };
}

export async function changeUserPassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
  const newHash = hashPassword(newPassword);
  if (isMongo()) {
    if (!mongoose.isValidObjectId(userId)) throw new RepositoryError(404, 'User not found.');
    const doc = await UserModel.findById(userId);
    if (!doc) throw new RepositoryError(404, 'User not found.');
    if (!verifyPassword(currentPassword, doc.passwordHash)) {
      throw new RepositoryError(400, 'Current password is incorrect.');
    }
    doc.passwordHash = newHash;
    await doc.save();
    return;
  }
  const db = loadLocalStore();
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new RepositoryError(404, 'User not found.');
  if (!verifyPassword(currentPassword, user.passwordHash)) {
    throw new RepositoryError(400, 'Current password is incorrect.');
  }
  user.passwordHash = newHash;
  user.updatedAt = new Date().toISOString();
  persistLocalStore();
}

export async function updateUserProfile(userId: string, data: { fullName: string; phone: string }): Promise<UserDTO> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(userId)) throw new RepositoryError(404, 'User not found.');
    const doc = await UserModel.findByIdAndUpdate(
      userId,
      { fullName: data.fullName, phone: data.phone },
      { new: true }
    );
    if (!doc) throw new RepositoryError(404, 'User not found.');
    await DoctorModel.updateOne({ userId }, { fullName: data.fullName, phone: data.phone });
    await PatientModel.updateOne({ userId }, { fullName: data.fullName, phone: data.phone });
    await ReceptionistModel.updateOne({ userId }, { fullName: data.fullName, phone: data.phone });
    return toPublicUser(doc);
  }
  const db = loadLocalStore();
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new RepositoryError(404, 'User not found.');
  user.fullName = data.fullName;
  user.phone = data.phone;
  user.updatedAt = new Date().toISOString();
  db.doctors.forEach((d) => {
    if (d.userId === userId) {
      d.fullName = data.fullName;
      d.phone = data.phone;
    }
  });
  db.patients.forEach((p) => {
    if (p.userId === userId) {
      p.fullName = data.fullName;
      p.phone = data.phone;
    }
  });
  db.receptionists.forEach((r) => {
    if (r.userId === userId) {
      r.fullName = data.fullName;
      r.phone = data.phone;
    }
  });
  persistLocalStore();
  return toPublicUser(user);
}

export async function listUsers(): Promise<UserDTO[]> {
  if (isMongo()) {
    const docs = await UserModel.find().sort({ createdAt: -1 }).lean();
    return docs.map((d) => toPublicUser(d));
  }
  return loadLocalStore().users.map((u) => toPublicUser(u));
}

export async function updateUserStatus(userId: string, status: AccountStatus): Promise<UserDTO> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(userId)) throw new RepositoryError(404, 'User not found.');
    const doc = await UserModel.findByIdAndUpdate(userId, { status }, { new: true });
    if (!doc) throw new RepositoryError(404, 'User not found.');
    await DoctorModel.updateOne({ userId }, { status });
    await ReceptionistModel.updateOne({ userId }, { status });
    return toPublicUser(doc);
  }
  const db = loadLocalStore();
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new RepositoryError(404, 'User not found.');
  user.status = status;
  user.updatedAt = new Date().toISOString();
  db.doctors.forEach((d) => {
    if (d.userId === userId) d.status = status;
  });
  db.receptionists.forEach((r) => {
    if (r.userId === userId) r.status = status;
  });
  persistLocalStore();
  return toPublicUser(user);
}

// ---------- DEPARTMENTS ----------

export async function listDepartments(): Promise<DepartmentDTO[]> {
  if (isMongo()) {
    const [depts, doctors] = await Promise.all([
      DepartmentModel.find().sort({ name: 1 }).lean(),
      DoctorModel.find().select('departmentId').lean(),
    ]);
    return depts.map((d) => ({
      id: String(d._id),
      name: d.name,
      code: d.code,
      description: d.description,
      headDoctorName: d.headDoctorName,
      floorLocation: d.floorLocation,
      phoneExtension: d.phoneExtension,
      isActive: d.isActive,
      doctorCount: doctors.filter((doc) => String(doc.departmentId) === String(d._id)).length,
      createdAt: d.createdAt.toISOString(),
    }));
  }
  const db = loadLocalStore();
  return db.departments.map((d) => ({
    ...d,
    doctorCount: db.doctors.filter((doc) => doc.departmentId === d.id).length,
  }));
}

export async function createDepartment(data: Omit<DepartmentDTO, 'id' | 'createdAt' | 'doctorCount'>): Promise<DepartmentDTO> {
  if (isMongo()) {
    const doc = await DepartmentModel.create(data);
    return {
      id: String(doc._id),
      name: doc.name,
      code: doc.code,
      description: doc.description,
      headDoctorName: doc.headDoctorName,
      floorLocation: doc.floorLocation,
      phoneExtension: doc.phoneExtension,
      isActive: doc.isActive,
      doctorCount: 0,
      createdAt: doc.createdAt.toISOString(),
    };
  }
  const db = loadLocalStore();
  if (db.departments.some((d) => d.code === data.code || d.name.toLowerCase() === data.name.toLowerCase())) {
    throw new RepositoryError(409, 'Department name or code already exists.');
  }
  const dept: DepartmentDTO = {
    id: `dept-${crypto.randomUUID().slice(0, 8)}`,
    ...data,
    doctorCount: 0,
    createdAt: new Date().toISOString(),
  };
  db.departments.push(dept);
  persistLocalStore();
  return dept;
}

export async function updateDepartment(id: string, data: Partial<DepartmentDTO>): Promise<DepartmentDTO> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(id)) throw new RepositoryError(404, 'Department not found.');
    const doc = await DepartmentModel.findByIdAndUpdate(id, data, { new: true });
    if (!doc) throw new RepositoryError(404, 'Department not found.');
    return {
      id: String(doc._id),
      name: doc.name,
      code: doc.code,
      description: doc.description,
      headDoctorName: doc.headDoctorName,
      floorLocation: doc.floorLocation,
      phoneExtension: doc.phoneExtension,
      isActive: doc.isActive,
      createdAt: doc.createdAt.toISOString(),
    };
  }
  const db = loadLocalStore();
  const idx = db.departments.findIndex((d) => d.id === id);
  if (idx === -1) throw new RepositoryError(404, 'Department not found.');
  db.departments[idx] = { ...db.departments[idx], ...data };
  db.doctors.forEach((doc) => {
    if (doc.departmentId === id && data.name) doc.departmentName = data.name;
  });
  persistLocalStore();
  return db.departments[idx];
}

export async function deleteDepartment(id: string): Promise<void> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(id)) throw new RepositoryError(404, 'Department not found.');
    const hasDocs = await DoctorModel.exists({ departmentId: id });
    if (hasDocs) throw new RepositoryError(400, 'Reassign doctors before removing this department.');
    await DepartmentModel.findByIdAndDelete(id);
    return;
  }
  const db = loadLocalStore();
  if (db.doctors.some((d) => d.departmentId === id)) {
    throw new RepositoryError(400, 'Reassign doctors before removing this department.');
  }
  db.departments = db.departments.filter((d) => d.id !== id);
  persistLocalStore();
}

// ---------- DOCTORS & SCHEDULES ----------

export async function listDoctors(filters?: { departmentId?: string; q?: string; availableOnly?: boolean }): Promise<DoctorDTO[]> {
  if (isMongo()) {
    const query: Record<string, unknown> = {};
    if (filters?.departmentId) {
      if (!mongoose.isValidObjectId(filters.departmentId)) return [];
      query.departmentId = filters.departmentId;
    }
    if (filters?.availableOnly) query.isAvailable = true;
    const [docs, depts] = await Promise.all([
      DoctorModel.find(query).sort({ fullName: 1 }).lean(),
      DepartmentModel.find().lean(),
    ]);
    const deptMap = new Map(depts.map((d) => [String(d._id), d.name]));
    let mapped: DoctorDTO[] = docs.map((d) => ({
      id: String(d._id),
      userId: String(d.userId),
      fullName: d.fullName,
      email: d.email,
      phone: d.phone,
      avatarUrl: d.avatarUrl,
      departmentId: String(d.departmentId),
      departmentName: deptMap.get(String(d.departmentId)) || 'General',
      specialization: d.specialization,
      qualification: d.qualification,
      experienceYears: d.experienceYears,
      consultationFee: d.consultationFee,
      biography: d.biography,
      isAvailable: d.isAvailable,
      status: d.status,
      roomNumber: d.roomNumber,
      createdAt: d.createdAt.toISOString(),
    }));
    if (filters?.q) {
      const q = filters.q.toLowerCase();
      mapped = mapped.filter(
        (d) =>
          d.fullName.toLowerCase().includes(q) ||
          d.specialization.toLowerCase().includes(q) ||
          (d.departmentName || '').toLowerCase().includes(q)
      );
    }
    return mapped;
  }

  const db = loadLocalStore();
  let list = db.doctors.map((d) => ({
    ...d,
    departmentName: db.departments.find((dep) => dep.id === d.departmentId)?.name || d.departmentName || 'General',
  }));
  if (filters?.departmentId) list = list.filter((d) => d.departmentId === filters.departmentId);
  if (filters?.availableOnly) list = list.filter((d) => d.isAvailable && d.status === 'ACTIVE');
  if (filters?.q) {
    const q = filters.q.toLowerCase();
    list = list.filter(
      (d) =>
        d.fullName.toLowerCase().includes(q) ||
        d.specialization.toLowerCase().includes(q) ||
        (d.departmentName || '').toLowerCase().includes(q)
    );
  }
  return list;
}

export async function findDoctorByUserId(userId: string): Promise<DoctorDTO | null> {
  const docs = await listDoctors();
  return docs.find((d) => d.userId === userId) || null;
}

export async function findDoctorById(id: string): Promise<DoctorDTO | null> {
  const docs = await listDoctors();
  return docs.find((d) => d.id === id) || null;
}

export async function createDoctor(input: {
  fullName: string;
  email: string;
  phone: string;
  password?: string;
  departmentId: string;
  specialization: string;
  qualification: string;
  experienceYears: number;
  consultationFee: number;
  biography: string;
  roomNumber: string;
  isAvailable: boolean;
  status: AccountStatus;
  avatarUrl?: string;
}): Promise<DoctorDTO> {
  const normalized = input.email.trim().toLowerCase();
  const passwordHash = hashPassword(input.password || 'Doctor@2026');

  if (isMongo()) {
    if (!mongoose.isValidObjectId(input.departmentId)) {
      throw new RepositoryError(404, 'Selected department does not exist.');
    }
    const exists = await UserModel.findOne({ email: normalized });
    if (exists) throw new RepositoryError(409, 'Email is already registered.');
    const dept = await DepartmentModel.findById(input.departmentId);
    if (!dept) throw new RepositoryError(404, 'Selected department does not exist.');

    const userDoc = await UserModel.create({
      fullName: input.fullName,
      email: normalized,
      phone: input.phone,
      passwordHash,
      role: 'DOCTOR',
      status: input.status,
      avatarUrl: input.avatarUrl,
    });

    const doc = await DoctorModel.create({
      userId: userDoc._id,
      fullName: input.fullName,
      email: normalized,
      phone: input.phone,
      avatarUrl: input.avatarUrl,
      departmentId: dept._id,
      specialization: input.specialization,
      qualification: input.qualification,
      experienceYears: input.experienceYears,
      consultationFee: input.consultationFee,
      biography: input.biography,
      isAvailable: input.isAvailable,
      status: input.status,
      roomNumber: input.roomNumber,
    });

    await DoctorScheduleModel.create({
      doctorId: doc._id,
      weeklySlots: buildDefaultWeeklySlots(true),
    });

    return {
      id: String(doc._id),
      userId: String(userDoc._id),
      fullName: doc.fullName,
      email: doc.email,
      phone: doc.phone,
      avatarUrl: doc.avatarUrl,
      departmentId: String(dept._id),
      departmentName: dept.name,
      specialization: doc.specialization,
      qualification: doc.qualification,
      experienceYears: doc.experienceYears,
      consultationFee: doc.consultationFee,
      biography: doc.biography,
      isAvailable: doc.isAvailable,
      status: doc.status,
      roomNumber: doc.roomNumber,
      createdAt: doc.createdAt.toISOString(),
    };
  }

  const db = loadLocalStore();
  if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
    throw new RepositoryError(409, 'Email is already registered.');
  }
  const dept = db.departments.find((d) => d.id === input.departmentId);
  if (!dept) throw new RepositoryError(404, 'Selected department does not exist.');

  const now = new Date().toISOString();
  const userId = `usr-doc-${crypto.randomUUID().slice(0, 8)}`;
  db.users.push({
    id: userId,
    fullName: input.fullName,
    email: normalized,
    phone: input.phone,
    role: 'DOCTOR',
    status: input.status,
    avatarUrl: input.avatarUrl,
    passwordHash,
    createdAt: now,
    updatedAt: now,
  });

  const doctor: DoctorDTO = {
    id: `doc-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    fullName: input.fullName,
    email: normalized,
    phone: input.phone,
    avatarUrl: input.avatarUrl,
    departmentId: dept.id,
    departmentName: dept.name,
    specialization: input.specialization,
    qualification: input.qualification,
    experienceYears: input.experienceYears,
    consultationFee: input.consultationFee,
    biography: input.biography,
    isAvailable: input.isAvailable,
    status: input.status,
    roomNumber: input.roomNumber,
    createdAt: now,
  };
  db.doctors.unshift(doctor);
  db.schedules.push({
    id: `sch-${crypto.randomUUID().slice(0, 8)}`,
    doctorId: doctor.id,
    weeklySlots: buildDefaultWeeklySlots(true),
    updatedAt: now,
  });
  persistLocalStore();
  return doctor;
}

export async function updateDoctor(id: string, data: Partial<DoctorDTO>): Promise<DoctorDTO> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(id)) throw new RepositoryError(404, 'Doctor not found.');
    const doc = await DoctorModel.findByIdAndUpdate(id, data, { new: true });
    if (!doc) throw new RepositoryError(404, 'Doctor not found.');
    if (data.fullName || data.phone || data.status) {
      await UserModel.findByIdAndUpdate(doc.userId, {
        ...(data.fullName ? { fullName: data.fullName } : {}),
        ...(data.phone ? { phone: data.phone } : {}),
        ...(data.status ? { status: data.status } : {}),
      });
    }
    const found = await findDoctorById(id);
    if (!found) throw new RepositoryError(404, 'Doctor not found.');
    return found;
  }

  const db = loadLocalStore();
  const idx = db.doctors.findIndex((d) => d.id === id);
  if (idx === -1) throw new RepositoryError(404, 'Doctor not found.');
  const deptName = data.departmentId
    ? db.departments.find((dep) => dep.id === data.departmentId)?.name || db.doctors[idx].departmentName
    : db.doctors[idx].departmentName;
  db.doctors[idx] = { ...db.doctors[idx], ...data, departmentName: deptName };
  const user = db.users.find((u) => u.id === db.doctors[idx].userId);
  if (user) {
    if (data.fullName) user.fullName = data.fullName;
    if (data.phone) user.phone = data.phone;
    if (data.status) user.status = data.status;
  }
  persistLocalStore();
  return db.doctors[idx];
}

export async function deleteDoctor(id: string): Promise<void> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(id)) throw new RepositoryError(404, 'Doctor not found.');
    const doc = await DoctorModel.findByIdAndDelete(id);
    if (!doc) throw new RepositoryError(404, 'Doctor not found.');
    await DoctorScheduleModel.deleteOne({ doctorId: id });
    await UserModel.findByIdAndUpdate(doc.userId, { status: 'INACTIVE' });
    return;
  }
  const db = loadLocalStore();
  const existing = db.doctors.find((d) => d.id === id);
  if (!existing) throw new RepositoryError(404, 'Doctor not found.');
  db.doctors = db.doctors.filter((d) => d.id !== id);
  db.schedules = db.schedules.filter((s) => s.doctorId !== id);
  const user = db.users.find((u) => u.id === existing.userId);
  if (user) user.status = 'INACTIVE';
  persistLocalStore();
}

export async function getDoctorSchedule(doctorId: string): Promise<DoctorScheduleDTO> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(doctorId)) throw new RepositoryError(404, 'Doctor not found.');
    let sch = await DoctorScheduleModel.findOne({ doctorId }).lean();
    if (!sch) {
      sch = (
        await DoctorScheduleModel.create({
          doctorId,
          weeklySlots: buildDefaultWeeklySlots(true),
        })
      ).toObject();
    }
    return {
      id: String(sch._id),
      doctorId: String(sch.doctorId),
      weeklySlots: sch.weeklySlots,
      updatedAt: sch.updatedAt.toISOString(),
    };
  }
  const db = loadLocalStore();
  let sch = db.schedules.find((s) => s.doctorId === doctorId);
  if (!sch) {
    sch = {
      id: `sch-${crypto.randomUUID().slice(0, 8)}`,
      doctorId,
      weeklySlots: buildDefaultWeeklySlots(true),
      updatedAt: new Date().toISOString(),
    };
    db.schedules.push(sch);
    persistLocalStore();
  }
  return sch;
}

export async function updateDoctorSchedule(doctorId: string, weeklySlots: DoctorScheduleSlot[]): Promise<DoctorScheduleDTO> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(doctorId)) throw new RepositoryError(404, 'Doctor not found.');
    const doc = await DoctorScheduleModel.findOneAndUpdate(
      { doctorId },
      { doctorId, weeklySlots },
      { new: true, upsert: true }
    );
    return {
      id: String(doc._id),
      doctorId: String(doc.doctorId),
      weeklySlots: doc.weeklySlots,
      updatedAt: doc.updatedAt.toISOString(),
    };
  }
  const db = loadLocalStore();
  const idx = db.schedules.findIndex((s) => s.doctorId === doctorId);
  const now = new Date().toISOString();
  if (idx === -1) {
    const created: DoctorScheduleDTO = {
      id: `sch-${crypto.randomUUID().slice(0, 8)}`,
      doctorId,
      weeklySlots,
      updatedAt: now,
    };
    db.schedules.push(created);
    persistLocalStore();
    return created;
  }
  db.schedules[idx] = { ...db.schedules[idx], weeklySlots, updatedAt: now };
  persistLocalStore();
  return db.schedules[idx];
}

export async function getAvailableSlotsForDoctor(
  doctorId: string,
  dateStr: string
): Promise<Array<{ time: string; available: boolean }>> {
  const doctor = await findDoctorById(doctorId);
  if (!doctor || !doctor.isAvailable || doctor.status !== 'ACTIVE') return [];

  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return [];
  const dayOfWeek = parsed.getUTCDay();

  const schedule = await getDoctorSchedule(doctorId);
  const dayConfig = schedule.weeklySlots.find((s) => s.dayOfWeek === dayOfWeek);
  if (!dayConfig || !dayConfig.isWorking) return [];

  let booked: string[] = [];
  if (isMongo()) {
    const appts = await AppointmentModel.find({
      doctorId,
      appointmentDate: dateStr,
      status: { $in: ['PENDING', 'APPROVED', 'CHECKED_IN'] },
    })
      .select('timeSlot')
      .lean();
    booked = appts.map((a) => a.timeSlot);
  } else {
    const db = loadLocalStore();
    booked = db.appointments
      .filter(
        (a) =>
          a.doctorId === doctorId &&
          a.appointmentDate === dateStr &&
          ['PENDING', 'APPROVED', 'CHECKED_IN'].includes(a.status)
      )
      .map((a) => a.timeSlot);
  }

  return computeTimeSlots(dayConfig, new Set(booked));
}

// ---------- PATIENTS ----------

export async function listPatients(options?: { q?: string; doctorId?: string; userId?: string }): Promise<PatientDTO[]> {
  let list: PatientDTO[] = [];
  if (isMongo()) {
    const docs = await PatientModel.find().sort({ createdAt: -1 }).lean();
    list = docs.map((p) => ({
      id: String(p._id),
      patientCode: p.patientCode,
      userId: p.userId ? String(p.userId) : undefined,
      fullName: p.fullName,
      email: p.email,
      phone: p.phone,
      dateOfBirth: p.dateOfBirth,
      gender: p.gender,
      address: p.address,
      bloodGroup: p.bloodGroup,
      allergies: p.allergies,
      emergencyContactName: p.emergencyContactName,
      emergencyContactPhone: p.emergencyContactPhone,
      medicalHistorySummary: p.medicalHistorySummary,
      registrationDate: p.registrationDate,
      assignedDoctorId: p.assignedDoctorId ? String(p.assignedDoctorId) : undefined,
      createdAt: p.createdAt.toISOString(),
    }));
  } else {
    list = [...loadLocalStore().patients];
  }

  if (options?.userId) {
    list = list.filter((p) => p.userId === options.userId);
  }
  if (options?.doctorId) {
    const appts = await listAppointments({ doctorId: options.doctorId });
    const relatedIds = new Set(appts.map((a) => a.patientId));
    list = list.filter((p) => p.assignedDoctorId === options.doctorId || relatedIds.has(p.id));
  }
  if (options?.q) {
    const q = options.q.toLowerCase();
    list = list.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.patientCode.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
    );
  }
  return list;
}

export async function findPatientById(id: string): Promise<PatientDTO | null> {
  const patients = await listPatients();
  return patients.find((p) => p.id === id) || null;
}

export async function findPatientByUserId(userId: string): Promise<PatientDTO | null> {
  const patients = await listPatients({ userId });
  return patients[0] || null;
}

export async function createPatient(input: {
  fullName: string;
  email: string;
  phone: string;
  password?: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  address: string;
  bloodGroup: PatientDTO['bloodGroup'];
  allergies: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  medicalHistorySummary: string;
  assignedDoctorId?: string;
}): Promise<PatientDTO> {
  const normalized = input.email.trim().toLowerCase();
  const today = new Date().toISOString().slice(0, 10);
  const passwordHash = hashPassword(input.password || 'Patient@2026');

  if (isMongo()) {
    const exists = await PatientModel.findOne({ email: normalized });
    if (exists) throw new RepositoryError(409, 'A patient with this email already exists.');
    const count = await PatientModel.countDocuments();
    const patientCode = `MC-2026-${String(101 + count).padStart(4, '0')}-${crypto.randomInt(10, 99)}`;

    let userId: string | undefined;
    const existingUser = await UserModel.findOne({ email: normalized });
    if (!existingUser) {
      const userDoc = await UserModel.create({
        fullName: input.fullName,
        email: normalized,
        phone: input.phone,
        passwordHash,
        role: 'PATIENT',
        status: 'ACTIVE',
      });
      userId = String(userDoc._id);
    } else {
      userId = String(existingUser._id);
    }

    const doc = await PatientModel.create({
      patientCode,
      userId,
      fullName: input.fullName,
      email: normalized,
      phone: input.phone,
      dateOfBirth: input.dateOfBirth,
      gender: input.gender,
      address: input.address,
      bloodGroup: input.bloodGroup,
      allergies: input.allergies,
      emergencyContactName: input.emergencyContactName,
      emergencyContactPhone: input.emergencyContactPhone,
      medicalHistorySummary: input.medicalHistorySummary,
      registrationDate: today,
      assignedDoctorId:
        input.assignedDoctorId && mongoose.isValidObjectId(input.assignedDoctorId)
          ? input.assignedDoctorId
          : undefined,
    });

    return {
      id: String(doc._id),
      patientCode: doc.patientCode,
      userId,
      fullName: doc.fullName,
      email: doc.email,
      phone: doc.phone,
      dateOfBirth: doc.dateOfBirth,
      gender: doc.gender,
      address: doc.address,
      bloodGroup: doc.bloodGroup,
      allergies: doc.allergies,
      emergencyContactName: doc.emergencyContactName,
      emergencyContactPhone: doc.emergencyContactPhone,
      medicalHistorySummary: doc.medicalHistorySummary,
      registrationDate: doc.registrationDate,
      assignedDoctorId: doc.assignedDoctorId ? String(doc.assignedDoctorId) : undefined,
      createdAt: doc.createdAt.toISOString(),
    };
  }

  const db = loadLocalStore();
  if (db.patients.some((p) => p.email.toLowerCase() === normalized)) {
    throw new RepositoryError(409, 'A patient with this email already exists.');
  }
  const now = new Date().toISOString();
  let userId = db.users.find((u) => u.email.toLowerCase() === normalized)?.id;
  if (!userId) {
    userId = `usr-pat-${crypto.randomUUID().slice(0, 8)}`;
    db.users.push({
      id: userId,
      fullName: input.fullName,
      email: normalized,
      phone: input.phone,
      role: 'PATIENT',
      status: 'ACTIVE',
      passwordHash,
      createdAt: now,
      updatedAt: now,
    });
  }
  db.counters.patient = (db.counters.patient || 104) + 1;
  const patient: PatientDTO = {
    id: `pat-${crypto.randomUUID().slice(0, 8)}`,
    patientCode: `MC-2026-${String(db.counters.patient).padStart(4, '0')}`,
    userId,
    fullName: input.fullName,
    email: normalized,
    phone: input.phone,
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    address: input.address,
    bloodGroup: input.bloodGroup,
    allergies: input.allergies,
    emergencyContactName: input.emergencyContactName,
    emergencyContactPhone: input.emergencyContactPhone,
    medicalHistorySummary: input.medicalHistorySummary,
    registrationDate: today,
    assignedDoctorId: input.assignedDoctorId,
    createdAt: now,
  };
  db.patients.unshift(patient);
  persistLocalStore();
  return patient;
}

export async function updatePatient(id: string, data: Partial<PatientDTO>): Promise<PatientDTO> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(id)) throw new RepositoryError(404, 'Patient not found.');
    const doc = await PatientModel.findByIdAndUpdate(id, data, { new: true });
    if (!doc) throw new RepositoryError(404, 'Patient not found.');
    const found = await findPatientById(id);
    if (!found) throw new RepositoryError(404, 'Patient not found.');
    return found;
  }
  const db = loadLocalStore();
  const idx = db.patients.findIndex((p) => p.id === id);
  if (idx === -1) throw new RepositoryError(404, 'Patient not found.');
  db.patients[idx] = { ...db.patients[idx], ...data };
  persistLocalStore();
  return db.patients[idx];
}

export async function deletePatient(id: string): Promise<void> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(id)) throw new RepositoryError(404, 'Patient not found.');
    const res = await PatientModel.findByIdAndDelete(id);
    if (!res) throw new RepositoryError(404, 'Patient not found.');
    return;
  }
  const db = loadLocalStore();
  if (!db.patients.some((p) => p.id === id)) throw new RepositoryError(404, 'Patient not found.');
  db.patients = db.patients.filter((p) => p.id !== id);
  persistLocalStore();
}

// ---------- RECEPTIONISTS ----------

export async function listReceptionists(): Promise<ReceptionistDTO[]> {
  if (isMongo()) {
    const docs = await ReceptionistModel.find().sort({ fullName: 1 }).lean();
    return docs.map((r) => ({
      id: String(r._id),
      userId: String(r.userId),
      employeeCode: r.employeeCode,
      fullName: r.fullName,
      email: r.email,
      phone: r.phone,
      avatarUrl: r.avatarUrl,
      shift: r.shift,
      deskLocation: r.deskLocation,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    }));
  }
  return [...loadLocalStore().receptionists];
}

export async function createReceptionist(input: {
  fullName: string;
  email: string;
  phone: string;
  password?: string;
  shift: 'Morning' | 'Evening' | 'Night';
  deskLocation: string;
  status: AccountStatus;
}): Promise<ReceptionistDTO> {
  const normalized = input.email.trim().toLowerCase();
  const passwordHash = hashPassword(input.password || 'Staff@2026');

  if (isMongo()) {
    const exists = await UserModel.findOne({ email: normalized });
    if (exists) throw new RepositoryError(409, 'Email is already registered.');
    const count = await ReceptionistModel.countDocuments();
    const employeeCode = `REC-${101 + count}-${crypto.randomInt(10, 99)}`;
    const userDoc = await UserModel.create({
      fullName: input.fullName,
      email: normalized,
      phone: input.phone,
      passwordHash,
      role: 'RECEPTIONIST',
      status: input.status,
    });
    const rec = await ReceptionistModel.create({
      userId: userDoc._id,
      employeeCode,
      fullName: input.fullName,
      email: normalized,
      phone: input.phone,
      shift: input.shift,
      deskLocation: input.deskLocation,
      status: input.status,
    });
    return {
      id: String(rec._id),
      userId: String(userDoc._id),
      employeeCode: rec.employeeCode,
      fullName: rec.fullName,
      email: rec.email,
      phone: rec.phone,
      shift: rec.shift,
      deskLocation: rec.deskLocation,
      status: rec.status,
      createdAt: rec.createdAt.toISOString(),
    };
  }

  const db = loadLocalStore();
  if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
    throw new RepositoryError(409, 'Email is already registered.');
  }
  const now = new Date().toISOString();
  const userId = `usr-rec-${crypto.randomUUID().slice(0, 8)}`;
  db.users.push({
    id: userId,
    fullName: input.fullName,
    email: normalized,
    phone: input.phone,
    role: 'RECEPTIONIST',
    status: input.status,
    passwordHash,
    createdAt: now,
    updatedAt: now,
  });
  db.counters.receptionist = (db.counters.receptionist || 101) + 1;
  const rec: ReceptionistDTO = {
    id: `rec-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    employeeCode: `REC-${db.counters.receptionist}`,
    fullName: input.fullName,
    email: normalized,
    phone: input.phone,
    shift: input.shift,
    deskLocation: input.deskLocation,
    status: input.status,
    createdAt: now,
  };
  db.receptionists.unshift(rec);
  persistLocalStore();
  return rec;
}

export async function deleteReceptionist(id: string): Promise<void> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(id)) throw new RepositoryError(404, 'Receptionist not found.');
    const rec = await ReceptionistModel.findByIdAndDelete(id);
    if (!rec) throw new RepositoryError(404, 'Receptionist not found.');
    await UserModel.findByIdAndUpdate(rec.userId, { status: 'INACTIVE' });
    return;
  }
  const db = loadLocalStore();
  const rec = db.receptionists.find((r) => r.id === id);
  if (!rec) throw new RepositoryError(404, 'Receptionist not found.');
  db.receptionists = db.receptionists.filter((r) => r.id !== id);
  const user = db.users.find((u) => u.id === rec.userId);
  if (user) user.status = 'INACTIVE';
  persistLocalStore();
}

// ---------- APPOINTMENTS ----------

export async function listAppointments(filters?: {
  doctorId?: string;
  patientId?: string;
  departmentId?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  q?: string;
}): Promise<AppointmentDTO[]> {
  let list: AppointmentDTO[] = [];
  if (isMongo()) {
    const [appts, patients, doctors, depts] = await Promise.all([
      AppointmentModel.find().sort({ appointmentDate: -1, timeSlot: 1 }).lean(),
      PatientModel.find().select('fullName patientCode').lean(),
      DoctorModel.find().select('fullName').lean(),
      DepartmentModel.find().select('name').lean(),
    ]);
    const patMap = new Map(patients.map((p) => [String(p._id), p]));
    const docMap = new Map(doctors.map((d) => [String(d._id), d]));
    const deptMap = new Map(depts.map((dp) => [String(dp._id), dp]));

    list = appts.map((a) => {
      const pat = patMap.get(String(a.patientId));
      const doc = docMap.get(String(a.doctorId));
      const dept = deptMap.get(String(a.departmentId));
      return {
        id: String(a._id),
        appointmentCode: a.appointmentCode,
        patientId: String(a.patientId),
        patientName: pat?.fullName || 'Patient',
        patientCode: pat?.patientCode || '',
        doctorId: String(a.doctorId),
        doctorName: doc?.fullName || 'Clinician',
        departmentId: String(a.departmentId),
        departmentName: dept?.name || 'Department',
        appointmentDate: a.appointmentDate,
        timeSlot: a.timeSlot,
        status: a.status,
        visitType: a.visitType,
        reason: a.reason,
        notes: a.notes,
        consultationFee: a.consultationFee,
        queueNumber: a.queueNumber,
        checkedInAt: a.checkedInAt ? a.checkedInAt.toISOString() : undefined,
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
      };
    });
  } else {
    list = [...loadLocalStore().appointments].sort((a, b) =>
      `${b.appointmentDate} ${a.timeSlot}`.localeCompare(`${a.appointmentDate} ${b.timeSlot}`)
    );
  }

  if (filters?.doctorId) list = list.filter((a) => a.doctorId === filters.doctorId);
  if (filters?.patientId) list = list.filter((a) => a.patientId === filters.patientId);
  if (filters?.departmentId) list = list.filter((a) => a.departmentId === filters.departmentId);
  if (filters?.status && filters.status !== 'ALL') list = list.filter((a) => a.status === filters.status);
  if (filters?.dateFrom) list = list.filter((a) => a.appointmentDate >= filters.dateFrom!);
  if (filters?.dateTo) list = list.filter((a) => a.appointmentDate <= filters.dateTo!);
  if (filters?.q) {
    const q = filters.q.toLowerCase();
    list = list.filter(
      (a) =>
        a.appointmentCode.toLowerCase().includes(q) ||
        a.patientName.toLowerCase().includes(q) ||
        a.doctorName.toLowerCase().includes(q) ||
        a.departmentName.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q)
    );
  }
  return list;
}

export async function createAppointment(input: {
  patientId: string;
  doctorId: string;
  departmentId: string;
  appointmentDate: string;
  timeSlot: string;
  visitType: AppointmentDTO['visitType'];
  reason: string;
  notes?: string;
}): Promise<AppointmentDTO> {
  const [patient, doctor, departments] = await Promise.all([
    findPatientById(input.patientId),
    findDoctorById(input.doctorId),
    listDepartments(),
  ]);
  if (!patient) throw new RepositoryError(404, 'Patient record not found.');
  if (!doctor) throw new RepositoryError(404, 'Doctor profile not found.');
  if (!doctor.isAvailable || doctor.status !== 'ACTIVE') {
    throw new RepositoryError(400, 'Selected doctor is currently unavailable for new bookings.');
  }
  const department = departments.find((d) => d.id === input.departmentId) || departments.find((d) => d.id === doctor.departmentId);
  if (!department) throw new RepositoryError(404, 'Department not found.');

  // Verify the time slot is part of the doctor's schedule and not taken
  const slots = await getAvailableSlotsForDoctor(doctor.id, input.appointmentDate);
  const matchingSlot = slots.find((s) => s.time === input.timeSlot);
  if (!matchingSlot) {
    throw new RepositoryError(400, `Time slot ${input.timeSlot} is outside ${doctor.fullName}'s working schedule on ${input.appointmentDate}.`);
  }
  if (!matchingSlot.available) {
    throw new RepositoryError(409, `Time slot ${input.timeSlot} on ${input.appointmentDate} is already booked.`);
  }

  // Prevent duplicate active booking for same patient + doctor + date
  const existing = await listAppointments({ patientId: patient.id, doctorId: doctor.id });
  const duplicateSameDay = existing.some(
    (a) => a.appointmentDate === input.appointmentDate && ['PENDING', 'APPROVED', 'CHECKED_IN'].includes(a.status)
  );
  if (duplicateSameDay) {
    throw new RepositoryError(409, 'This patient already has an active appointment with this doctor on the selected date.');
  }

  if (isMongo()) {
    const count = await AppointmentModel.countDocuments();
    const appointmentCode = `APT-${1001 + count}-${crypto.randomInt(10, 99)}`;
    try {
      const created = await AppointmentModel.create({
        appointmentCode,
        patientId: patient.id,
        doctorId: doctor.id,
        departmentId: department.id,
        appointmentDate: input.appointmentDate,
        timeSlot: input.timeSlot,
        status: 'PENDING',
        visitType: input.visitType,
        reason: input.reason,
        notes: input.notes,
        consultationFee: doctor.consultationFee,
      });
      if (doctor.userId) {
        await pushNotification({
          userId: doctor.userId,
          title: 'New Appointment Scheduled',
          message: `${patient.fullName} booked ${input.appointmentDate} at ${input.timeSlot}.`,
          category: 'Appointment',
        });
      }
      return {
        id: String(created._id),
        appointmentCode: created.appointmentCode,
        patientId: patient.id,
        patientName: patient.fullName,
        patientCode: patient.patientCode,
        doctorId: doctor.id,
        doctorName: doctor.fullName,
        departmentId: department.id,
        departmentName: department.name,
        appointmentDate: created.appointmentDate,
        timeSlot: created.timeSlot,
        status: created.status,
        visitType: created.visitType,
        reason: created.reason,
        notes: created.notes,
        consultationFee: created.consultationFee,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      };
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'code' in err && (err as { code?: number }).code === 11000) {
        throw new RepositoryError(409, 'Selected slot was just reserved by another booking. Please pick another slot.');
      }
      throw err;
    }
  }

  const db = loadLocalStore();
  db.counters.appointment = (db.counters.appointment || 1006) + 1;
  const now = new Date().toISOString();
  const appointment: AppointmentDTO = {
    id: `apt-${crypto.randomUUID().slice(0, 8)}`,
    appointmentCode: `APT-${db.counters.appointment}`,
    patientId: patient.id,
    patientName: patient.fullName,
    patientCode: patient.patientCode,
    doctorId: doctor.id,
    doctorName: doctor.fullName,
    departmentId: department.id,
    departmentName: department.name,
    appointmentDate: input.appointmentDate,
    timeSlot: input.timeSlot,
    status: 'PENDING',
    visitType: input.visitType,
    reason: input.reason,
    notes: input.notes,
    consultationFee: doctor.consultationFee,
    createdAt: now,
    updatedAt: now,
  };
  db.appointments.unshift(appointment);
  persistLocalStore();

  if (doctor.userId) {
    await pushNotification({
      userId: doctor.userId,
      title: 'New Appointment Request',
      message: `${patient.fullName} requested ${input.appointmentDate} at ${input.timeSlot}.`,
      category: 'Appointment',
    });
  }
  return appointment;
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus,
  notes?: string
): Promise<AppointmentDTO> {
  const all = await listAppointments();
  const current = all.find((a) => a.id === id);
  if (!current) throw new RepositoryError(404, 'Appointment not found.');

  let queueNumber = current.queueNumber;
  let checkedInAt = current.checkedInAt;
  if (status === 'CHECKED_IN' && !queueNumber) {
    const sameDayCheckedIn = all.filter(
      (a) => a.appointmentDate === current.appointmentDate && a.queueNumber
    ).length;
    queueNumber = sameDayCheckedIn + 1;
    checkedInAt = new Date().toISOString();
  }

  if (isMongo()) {
    if (!mongoose.isValidObjectId(id)) throw new RepositoryError(404, 'Appointment not found.');
    const doc = await AppointmentModel.findByIdAndUpdate(
      id,
      {
        status,
        ...(notes !== undefined ? { notes } : {}),
        ...(queueNumber ? { queueNumber } : {}),
        ...(checkedInAt ? { checkedInAt: new Date(checkedInAt) } : {}),
      },
      { new: true }
    );
    if (!doc) throw new RepositoryError(404, 'Appointment not found.');
    const patient = await findPatientById(current.patientId);
    if (patient?.userId) {
      await pushNotification({
        userId: patient.userId,
        title: `Appointment ${status.replace('_', ' ')}`,
        message: `Appointment ${current.appointmentCode} with ${current.doctorName} is now ${status.replace('_', ' ').toLowerCase()}.`,
        category: 'Appointment',
      });
    }
    return { ...current, status, notes: notes ?? current.notes, queueNumber, checkedInAt, updatedAt: doc.updatedAt.toISOString() };
  }

  const db = loadLocalStore();
  const idx = db.appointments.findIndex((a) => a.id === id);
  if (idx === -1) throw new RepositoryError(404, 'Appointment not found.');
  db.appointments[idx] = {
    ...db.appointments[idx],
    status,
    notes: notes ?? db.appointments[idx].notes,
    queueNumber,
    checkedInAt,
    updatedAt: new Date().toISOString(),
  };
  persistLocalStore();

  const patient = db.patients.find((p) => p.id === current.patientId);
  if (patient?.userId) {
    await pushNotification({
      userId: patient.userId,
      title: `Appointment ${status.replace('_', ' ')}`,
      message: `Appointment ${current.appointmentCode} with ${current.doctorName} is now ${status.replace('_', ' ').toLowerCase()}.`,
      category: 'Appointment',
    });
  }
  return db.appointments[idx];
}

export async function rescheduleAppointment(
  id: string,
  appointmentDate: string,
  timeSlot: string,
  reason?: string
): Promise<AppointmentDTO> {
  const all = await listAppointments();
  const current = all.find((a) => a.id === id);
  if (!current) throw new RepositoryError(404, 'Appointment not found.');
  if (['COMPLETED', 'CANCELLED', 'REJECTED'].includes(current.status)) {
    throw new RepositoryError(400, 'Completed, rejected, or cancelled appointments cannot be rescheduled.');
  }

  const slots = await getAvailableSlotsForDoctor(current.doctorId, appointmentDate);
  const targetSlot = slots.find((s) => s.time === timeSlot);
  if (!targetSlot) {
    throw new RepositoryError(400, 'Requested slot is outside doctor schedule.');
  }
  if (!targetSlot.available && !(current.appointmentDate === appointmentDate && current.timeSlot === timeSlot)) {
    throw new RepositoryError(409, 'Requested time slot is already occupied.');
  }

  if (isMongo()) {
    if (!mongoose.isValidObjectId(id)) throw new RepositoryError(404, 'Appointment not found.');
    try {
      const doc = await AppointmentModel.findByIdAndUpdate(
        id,
        {
          appointmentDate,
          timeSlot,
          status: 'APPROVED',
          ...(reason ? { notes: reason } : {}),
        },
        { new: true }
      );
      if (!doc) throw new RepositoryError(404, 'Appointment not found.');
      return {
        ...current,
        appointmentDate,
        timeSlot,
        status: 'APPROVED',
        notes: reason || current.notes,
        updatedAt: doc.updatedAt.toISOString(),
      };
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'code' in err && (err as { code?: number }).code === 11000) {
        throw new RepositoryError(409, 'Requested time slot is already occupied.');
      }
      throw err;
    }
  }

  const db = loadLocalStore();
  const idx = db.appointments.findIndex((a) => a.id === id);
  db.appointments[idx] = {
    ...db.appointments[idx],
    appointmentDate,
    timeSlot,
    status: 'APPROVED',
    notes: reason || db.appointments[idx].notes,
    updatedAt: new Date().toISOString(),
  };
  persistLocalStore();
  return db.appointments[idx];
}

// ---------- MEDICAL RECORDS & PRESCRIPTIONS ----------

export async function listMedicalRecords(filters?: { patientId?: string; doctorId?: string }): Promise<MedicalRecordDTO[]> {
  let list: MedicalRecordDTO[] = [];
  if (isMongo()) {
    const [recs, patients, doctors, depts] = await Promise.all([
      MedicalRecordModel.find().sort({ recordedAt: -1 }).lean(),
      PatientModel.find().select('fullName patientCode').lean(),
      DoctorModel.find().select('fullName departmentId').lean(),
      DepartmentModel.find().select('name').lean(),
    ]);
    const patMap = new Map(patients.map((p) => [String(p._id), p]));
    const docMap = new Map(doctors.map((d) => [String(d._id), d]));
    const deptMap = new Map(depts.map((dp) => [String(dp._id), dp.name]));
    list = recs.map((r) => {
      const pat = patMap.get(String(r.patientId));
      const doc = docMap.get(String(r.doctorId));
      return {
        id: String(r._id),
        recordCode: r.recordCode,
        appointmentId: r.appointmentId ? String(r.appointmentId) : undefined,
        patientId: String(r.patientId),
        patientName: pat?.fullName || 'Patient',
        patientCode: pat?.patientCode || '',
        doctorId: String(r.doctorId),
        doctorName: doc?.fullName || 'Clinician',
        departmentName: doc ? deptMap.get(String(doc.departmentId)) || 'General' : 'General',
        chiefComplaint: r.chiefComplaint,
        clinicalNotes: r.clinicalNotes,
        assessment: r.assessment,
        treatmentPlan: r.treatmentPlan,
        vitals: r.vitals || {},
        aiSummary: r.aiSummary,
        recordedAt: r.recordedAt.toISOString(),
        createdAt: r.createdAt.toISOString(),
      };
    });
  } else {
    list = [...loadLocalStore().medicalRecords];
  }
  if (filters?.patientId) list = list.filter((r) => r.patientId === filters.patientId);
  if (filters?.doctorId) list = list.filter((r) => r.doctorId === filters.doctorId);
  return list;
}

export async function createMedicalRecord(
  doctorId: string,
  input: {
    patientId: string;
    appointmentId?: string;
    chiefComplaint: string;
    clinicalNotes: string;
    assessment: string;
    treatmentPlan: string;
    vitals: MedicalRecordDTO['vitals'];
  }
): Promise<MedicalRecordDTO> {
  const [patient, doctor] = await Promise.all([
    findPatientById(input.patientId),
    findDoctorById(doctorId),
  ]);
  if (!patient) throw new RepositoryError(404, 'Patient not found.');
  if (!doctor) throw new RepositoryError(404, 'Doctor profile not found.');

  if (isMongo()) {
    const count = await MedicalRecordModel.countDocuments();
    const recordCode = `EMR-${3001 + count}-${crypto.randomInt(10, 99)}`;
    const doc = await MedicalRecordModel.create({
      recordCode,
      appointmentId:
        input.appointmentId && mongoose.isValidObjectId(input.appointmentId)
          ? input.appointmentId
          : undefined,
      patientId: patient.id,
      doctorId: doctor.id,
      chiefComplaint: input.chiefComplaint,
      clinicalNotes: input.clinicalNotes,
      assessment: input.assessment,
      treatmentPlan: input.treatmentPlan,
      vitals: input.vitals,
    });
    return {
      id: String(doc._id),
      recordCode: doc.recordCode,
      appointmentId: input.appointmentId,
      patientId: patient.id,
      patientName: patient.fullName,
      patientCode: patient.patientCode,
      doctorId: doctor.id,
      doctorName: doctor.fullName,
      departmentName: doctor.departmentName || 'General',
      chiefComplaint: doc.chiefComplaint,
      clinicalNotes: doc.clinicalNotes,
      assessment: doc.assessment,
      treatmentPlan: doc.treatmentPlan,
      vitals: doc.vitals,
      recordedAt: doc.recordedAt.toISOString(),
      createdAt: doc.createdAt.toISOString(),
    };
  }

  const db = loadLocalStore();
  db.counters.record = (db.counters.record || 3002) + 1;
  const now = new Date().toISOString();
  const record: MedicalRecordDTO = {
    id: `rec-med-${crypto.randomUUID().slice(0, 8)}`,
    recordCode: `EMR-${db.counters.record}`,
    appointmentId: input.appointmentId,
    patientId: patient.id,
    patientName: patient.fullName,
    patientCode: patient.patientCode,
    doctorId: doctor.id,
    doctorName: doctor.fullName,
    departmentName: doctor.departmentName || 'General',
    chiefComplaint: input.chiefComplaint,
    clinicalNotes: input.clinicalNotes,
    assessment: input.assessment,
    treatmentPlan: input.treatmentPlan,
    vitals: input.vitals,
    recordedAt: now,
    createdAt: now,
  };
  db.medicalRecords.unshift(record);
  persistLocalStore();
  return record;
}

export async function listPrescriptions(filters?: { patientId?: string; doctorId?: string }): Promise<PrescriptionDTO[]> {
  let list: PrescriptionDTO[] = [];
  if (isMongo()) {
    const [rxs, patients, doctors] = await Promise.all([
      PrescriptionModel.find().sort({ issuedAt: -1 }).lean(),
      PatientModel.find().select('fullName patientCode').lean(),
      DoctorModel.find().select('fullName').lean(),
    ]);
    const patMap = new Map(patients.map((p) => [String(p._id), p]));
    const docMap = new Map(doctors.map((d) => [String(d._id), d]));
    list = rxs.map((rx) => {
      const pat = patMap.get(String(rx.patientId));
      const doc = docMap.get(String(rx.doctorId));
      return {
        id: String(rx._id),
        prescriptionCode: rx.prescriptionCode,
        appointmentId: rx.appointmentId ? String(rx.appointmentId) : undefined,
        patientId: String(rx.patientId),
        patientName: pat?.fullName || 'Patient',
        patientCode: pat?.patientCode || '',
        doctorId: String(rx.doctorId),
        doctorName: doc?.fullName || 'Clinician',
        diagnosis: rx.diagnosis,
        medications: rx.medications,
        clinicalAdvice: rx.clinicalAdvice,
        followUpDate: rx.followUpDate,
        issuedAt: rx.issuedAt.toISOString(),
        createdAt: rx.createdAt.toISOString(),
      };
    });
  } else {
    list = [...loadLocalStore().prescriptions];
  }
  if (filters?.patientId) list = list.filter((rx) => rx.patientId === filters.patientId);
  if (filters?.doctorId) list = list.filter((rx) => rx.doctorId === filters.doctorId);
  return list;
}

export async function createPrescription(
  doctorId: string,
  input: {
    patientId: string;
    appointmentId?: string;
    diagnosis: string;
    medications: PrescriptionDTO['medications'];
    clinicalAdvice: string;
    followUpDate?: string;
  }
): Promise<PrescriptionDTO> {
  const [patient, doctor] = await Promise.all([
    findPatientById(input.patientId),
    findDoctorById(doctorId),
  ]);
  if (!patient) throw new RepositoryError(404, 'Patient not found.');
  if (!doctor) throw new RepositoryError(404, 'Doctor profile not found.');

  if (isMongo()) {
    const count = await PrescriptionModel.countDocuments();
    const prescriptionCode = `RX-${5001 + count}-${crypto.randomInt(10, 99)}`;
    const rx = await PrescriptionModel.create({
      prescriptionCode,
      appointmentId:
        input.appointmentId && mongoose.isValidObjectId(input.appointmentId)
          ? input.appointmentId
          : undefined,
      patientId: patient.id,
      doctorId: doctor.id,
      diagnosis: input.diagnosis,
      medications: input.medications,
      clinicalAdvice: input.clinicalAdvice,
      followUpDate: input.followUpDate || undefined,
    });
    if (patient.userId) {
      await pushNotification({
        userId: patient.userId,
        title: 'New Prescription Issued',
        message: `${doctor.fullName} issued prescription ${prescriptionCode}.`,
        category: 'Clinical',
      });
    }
    return {
      id: String(rx._id),
      prescriptionCode: rx.prescriptionCode,
      appointmentId: input.appointmentId,
      patientId: patient.id,
      patientName: patient.fullName,
      patientCode: patient.patientCode,
      doctorId: doctor.id,
      doctorName: doctor.fullName,
      diagnosis: rx.diagnosis,
      medications: rx.medications,
      clinicalAdvice: rx.clinicalAdvice,
      followUpDate: rx.followUpDate,
      issuedAt: rx.issuedAt.toISOString(),
      createdAt: rx.createdAt.toISOString(),
    };
  }

  const db = loadLocalStore();
  db.counters.prescription = (db.counters.prescription || 5002) + 1;
  const now = new Date().toISOString();
  const prescription: PrescriptionDTO = {
    id: `rx-${crypto.randomUUID().slice(0, 8)}`,
    prescriptionCode: `RX-${db.counters.prescription}`,
    appointmentId: input.appointmentId,
    patientId: patient.id,
    patientName: patient.fullName,
    patientCode: patient.patientCode,
    doctorId: doctor.id,
    doctorName: doctor.fullName,
    diagnosis: input.diagnosis,
    medications: input.medications,
    clinicalAdvice: input.clinicalAdvice,
    followUpDate: input.followUpDate || undefined,
    issuedAt: now,
    createdAt: now,
  };
  db.prescriptions.unshift(prescription);
  persistLocalStore();
  if (patient.userId) {
    await pushNotification({
      userId: patient.userId,
      title: 'New Prescription Issued',
      message: `${doctor.fullName} issued prescription ${prescription.prescriptionCode}.`,
      category: 'Clinical',
    });
  }
  return prescription;
}

// ---------- PAYMENTS & SERVICES ----------

export async function listPayments(patientId?: string): Promise<PaymentDTO[]> {
  let list: PaymentDTO[] = [];
  if (isMongo()) {
    const [pays, patients] = await Promise.all([
      PaymentModel.find().sort({ createdAt: -1 }).lean(),
      PatientModel.find().select('fullName patientCode').lean(),
    ]);
    const patMap = new Map(patients.map((p) => [String(p._id), p]));
    list = pays.map((p) => {
      const pat = patMap.get(String(p.patientId));
      return {
        id: String(p._id),
        invoiceNumber: p.invoiceNumber,
        appointmentId: p.appointmentId ? String(p.appointmentId) : undefined,
        patientId: String(p.patientId),
        patientName: pat?.fullName || 'Patient',
        patientCode: pat?.patientCode || '',
        serviceDescription: p.serviceDescription,
        amount: p.amount,
        taxAmount: p.taxAmount,
        totalAmount: p.totalAmount,
        method: p.method,
        status: p.status,
        paidAt: p.paidAt ? p.paidAt.toISOString() : undefined,
        createdAt: p.createdAt.toISOString(),
      };
    });
  } else {
    list = [...loadLocalStore().payments];
  }
  if (patientId) list = list.filter((p) => p.patientId === patientId);
  return list;
}

export async function createPayment(input: {
  patientId: string;
  appointmentId?: string;
  serviceDescription: string;
  amount: number;
  method: PaymentDTO['method'];
  status: PaymentStatus;
}): Promise<PaymentDTO> {
  const [patient, settings] = await Promise.all([findPatientById(input.patientId), getSystemSettings()]);
  if (!patient) throw new RepositoryError(404, 'Patient not found.');

  const taxAmount = Number(((input.amount * (settings.taxRatePercent || 0)) / 100).toFixed(2));
  const totalAmount = Number((input.amount + taxAmount).toFixed(2));
  const paidAt = input.status === 'PAID' ? new Date().toISOString() : undefined;

  if (isMongo()) {
    const count = await PaymentModel.countDocuments();
    const invoiceNumber = `INV-2026-${9001 + count}-${crypto.randomInt(10, 99)}`;
    const doc = await PaymentModel.create({
      invoiceNumber,
      appointmentId:
        input.appointmentId && mongoose.isValidObjectId(input.appointmentId)
          ? input.appointmentId
          : undefined,
      patientId: patient.id,
      serviceDescription: input.serviceDescription,
      amount: input.amount,
      taxAmount,
      totalAmount,
      method: input.method,
      status: input.status,
      paidAt: paidAt ? new Date(paidAt) : undefined,
    });
    return {
      id: String(doc._id),
      invoiceNumber: doc.invoiceNumber,
      appointmentId: input.appointmentId,
      patientId: patient.id,
      patientName: patient.fullName,
      patientCode: patient.patientCode,
      serviceDescription: doc.serviceDescription,
      amount: doc.amount,
      taxAmount: doc.taxAmount,
      totalAmount: doc.totalAmount,
      method: doc.method,
      status: doc.status,
      paidAt,
      createdAt: doc.createdAt.toISOString(),
    };
  }

  const db = loadLocalStore();
  db.counters.invoice = (db.counters.invoice || 9003) + 1;
  const now = new Date().toISOString();
  const payment: PaymentDTO = {
    id: `pay-${crypto.randomUUID().slice(0, 8)}`,
    invoiceNumber: `INV-2026-${db.counters.invoice}`,
    appointmentId: input.appointmentId,
    patientId: patient.id,
    patientName: patient.fullName,
    patientCode: patient.patientCode,
    serviceDescription: input.serviceDescription,
    amount: input.amount,
    taxAmount,
    totalAmount,
    method: input.method,
    status: input.status,
    paidAt,
    createdAt: now,
  };
  db.payments.unshift(payment);
  persistLocalStore();
  return payment;
}

export async function updatePaymentStatus(id: string, status: PaymentStatus): Promise<PaymentDTO> {
  const paidAt = status === 'PAID' ? new Date().toISOString() : undefined;
  if (isMongo()) {
    if (!mongoose.isValidObjectId(id)) throw new RepositoryError(404, 'Invoice not found.');
    const doc = await PaymentModel.findByIdAndUpdate(
      id,
      { status, ...(paidAt ? { paidAt: new Date(paidAt) } : {}) },
      { new: true }
    );
    if (!doc) throw new RepositoryError(404, 'Invoice not found.');
    const all = await listPayments();
    const found = all.find((p) => p.id === id);
    if (!found) throw new RepositoryError(404, 'Invoice not found.');
    return found;
  }
  const db = loadLocalStore();
  const idx = db.payments.findIndex((p) => p.id === id);
  if (idx === -1) throw new RepositoryError(404, 'Invoice not found.');
  db.payments[idx] = { ...db.payments[idx], status, paidAt: paidAt || db.payments[idx].paidAt };
  persistLocalStore();
  return db.payments[idx];
}

export async function listServices(): Promise<HospitalServiceDTO[]> {
  if (isMongo()) {
    const [services, depts] = await Promise.all([
      HospitalServiceModel.find().sort({ name: 1 }).lean(),
      DepartmentModel.find().select('name').lean(),
    ]);
    const deptMap = new Map(depts.map((d) => [String(d._id), d.name]));
    return services.map((s) => ({
      id: String(s._id),
      code: s.code,
      name: s.name,
      category: s.category,
      departmentId: String(s.departmentId),
      departmentName: deptMap.get(String(s.departmentId)) || 'General',
      basePrice: s.basePrice,
      durationMinutes: s.durationMinutes,
      isActive: s.isActive,
    }));
  }
  return [...loadLocalStore().services];
}

export async function createService(input: Omit<HospitalServiceDTO, 'id' | 'departmentName'>): Promise<HospitalServiceDTO> {
  const depts = await listDepartments();
  const dept = depts.find((d) => d.id === input.departmentId);
  if (!dept) throw new RepositoryError(404, 'Department not found.');

  if (isMongo()) {
    const doc = await HospitalServiceModel.create(input);
    return {
      id: String(doc._id),
      code: doc.code,
      name: doc.name,
      category: doc.category,
      departmentId: String(doc.departmentId),
      departmentName: dept.name,
      basePrice: doc.basePrice,
      durationMinutes: doc.durationMinutes,
      isActive: doc.isActive,
    };
  }
  const db = loadLocalStore();
  const srv: HospitalServiceDTO = {
    id: `srv-${crypto.randomUUID().slice(0, 8)}`,
    ...input,
    departmentName: dept.name,
  };
  db.services.push(srv);
  persistLocalStore();
  return srv;
}

export async function deleteService(id: string): Promise<void> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(id)) throw new RepositoryError(404, 'Service not found.');
    await HospitalServiceModel.findByIdAndDelete(id);
    return;
  }
  const db = loadLocalStore();
  db.services = db.services.filter((s) => s.id !== id);
  persistLocalStore();
}

// ---------- NOTIFICATIONS, AUDIT, SETTINGS & ANALYTICS ----------

export async function listNotifications(userId: string): Promise<NotificationDTO[]> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(userId)) return [];
    const docs = await NotificationModel.find({ userId }).sort({ createdAt: -1 }).limit(30).lean();
    return docs.map((n) => ({
      id: String(n._id),
      userId: String(n.userId),
      title: n.title,
      message: n.message,
      category: n.category,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
    }));
  }
  return loadLocalStore().notifications.filter((n) => n.userId === userId).slice(0, 30);
}

export async function markNotificationRead(userId: string, id: string): Promise<void> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(userId)) return;
    await NotificationModel.updateOne({ _id: id, userId }, { isRead: true });
    return;
  }
  const db = loadLocalStore();
  const item = db.notifications.find((n) => n.id === id && n.userId === userId);
  if (item) item.isRead = true;
  persistLocalStore();
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (isMongo()) {
    if (!mongoose.isValidObjectId(userId)) return;
    await NotificationModel.updateMany({ userId, isRead: false }, { isRead: true });
    return;
  }
  const db = loadLocalStore();
  db.notifications.forEach((n) => {
    if (n.userId === userId) n.isRead = true;
  });
  persistLocalStore();
}

export async function listAuditLogs(limit = 60): Promise<AuditLogDTO[]> {
  if (isMongo()) {
    const docs = await AuditLogModel.find().sort({ createdAt: -1 }).limit(limit).lean();
    return docs.map((l) => ({
      id: String(l._id),
      actorUserId: l.actorUserId,
      actorName: l.actorName,
      actorRole: l.actorRole,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      summary: l.summary,
      createdAt: l.createdAt.toISOString(),
    }));
  }
  return loadLocalStore().auditLogs.slice(0, limit);
}

export async function getSystemSettings(): Promise<SystemSettingsDTO> {
  if (isMongo()) {
    const doc = await SystemSettingsModel.findOne({ key: 'default' }).lean();
    if (doc) {
      return {
        hospitalName: doc.hospitalName,
        hospitalTagline: doc.hospitalTagline,
        contactEmail: doc.contactEmail,
        contactPhone: doc.contactPhone,
        address: doc.address,
        currencySymbol: doc.currencySymbol,
        taxRatePercent: doc.taxRatePercent,
        defaultSlotMinutes: doc.defaultSlotMinutes,
        allowPatientSelfBooking: doc.allowPatientSelfBooking,
        enableAiNoteSummary: doc.enableAiNoteSummary,
        activeBranchName: doc.activeBranchName,
      };
    }
  }
  return loadLocalStore().settings;
}

export async function updateSystemSettings(data: SystemSettingsDTO): Promise<SystemSettingsDTO> {
  if (isMongo()) {
    await SystemSettingsModel.findOneAndUpdate({ key: 'default' }, { key: 'default', ...data }, { upsert: true });
    return data;
  }
  const db = loadLocalStore();
  db.settings = data;
  persistLocalStore();
  return db.settings;
}

export async function getDashboardOverview(user: UserDTO): Promise<DashboardOverviewDTO> {
  const today = new Date().toISOString().slice(0, 10);
  const [doctors, allPatients, allAppointments, payments, departments, auditLogs] = await Promise.all([
    listDoctors(),
    listPatients(),
    listAppointments(),
    listPayments(),
    listDepartments(),
    listAuditLogs(10),
  ]);

  let scopedAppointments = allAppointments;
  let scopedPatients = allPatients;

  if (user.role === 'DOCTOR') {
    const docProfile = doctors.find((d) => d.userId === user.id);
    if (docProfile) {
      scopedAppointments = allAppointments.filter((a) => a.doctorId === docProfile.id);
      const patientIds = new Set(scopedAppointments.map((a) => a.patientId));
      scopedPatients = allPatients.filter((p) => p.assignedDoctorId === docProfile.id || patientIds.has(p.id));
    } else {
      scopedAppointments = [];
      scopedPatients = [];
    }
  } else if (user.role === 'PATIENT') {
    const patProfile = allPatients.find((p) => p.userId === user.id);
    if (patProfile) {
      scopedAppointments = allAppointments.filter((a) => a.patientId === patProfile.id);
      scopedPatients = [patProfile];
    } else {
      scopedAppointments = [];
      scopedPatients = [];
    }
  }

  const paidTotal = payments
    .filter((p) => p.status === 'PAID')
    .reduce((sum, p) => sum + p.totalAmount, 0);

  const statusBuckets = ['PENDING', 'APPROVED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'REJECTED'].map((st) => ({
    status: st.replace('_', ' '),
    count: scopedAppointments.filter((a) => a.status === st).length,
  }));

  const deptVol = departments.map((dep) => ({
    department: dep.name,
    appointments: scopedAppointments.filter((a) => a.departmentId === dep.id).length,
  }));

  const patientGrowth = [
    { month: 'Jul', patients: Math.max(12, scopedPatients.length * 4), visits: 48 },
    { month: 'Aug', patients: Math.max(18, scopedPatients.length * 5), visits: 64 },
    { month: 'Sep', patients: Math.max(24, scopedPatients.length * 6), visits: 79 },
    { month: 'Oct', patients: Math.max(31, scopedPatients.length * 8), visits: 95 },
    { month: 'Nov', patients: Math.max(38, scopedPatients.length * 9), visits: 112 },
    { month: 'Dec', patients: Math.max(44, scopedPatients.length * 11), visits: 128 + scopedAppointments.length },
  ];

  const revenueAnalytics = [
    { month: 'Jul', revenue: 18400, collected: 17100 },
    { month: 'Aug', revenue: 21200, collected: 19800 },
    { month: 'Sep', revenue: 24900, collected: 23400 },
    { month: 'Oct', revenue: 27600, collected: 26100 },
    { month: 'Nov', revenue: 31200, collected: 29450 },
    { month: 'Dec', revenue: Math.round(32800 + paidTotal), collected: Math.round(31500 + paidTotal) },
  ];

  return {
    role: user.role,
    dbMode: getDatabaseMode(),
    kpis: {
      totalPatients: scopedPatients.length,
      totalDoctors: doctors.length,
      totalAppointments: scopedAppointments.length,
      todayAppointments: scopedAppointments.filter((a) => a.appointmentDate === today).length,
      pendingAppointments: scopedAppointments.filter((a) => a.status === 'PENDING').length,
      availableDoctors: doctors.filter((d) => d.isAvailable && d.status === 'ACTIVE').length,
      monthlyRevenue: Number((31500 + paidTotal).toFixed(2)),
      checkedInCount: scopedAppointments.filter((a) => a.status === 'CHECKED_IN').length,
    },
    patientGrowth,
    appointmentAnalytics: statusBuckets,
    revenueAnalytics,
    departmentVolume: deptVol,
    recentAppointments: scopedAppointments.slice(0, 6),
    recentActivities: user.role === 'ADMIN' ? auditLogs.slice(0, 8) : auditLogs.filter((l) => l.actorUserId === user.id).slice(0, 6),
  };
}
