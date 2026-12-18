import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { getDatabaseMode, verifyMongoConnection } from './src/lib/db.ts';
import { summarizeClinicalNote } from './src/lib/gemini.ts';
import {
  createRateLimiter,
  revokeSessionToken,
  signSessionToken,
  stripMongoOperators,
  verifySessionToken,
} from './src/lib/security.ts';
import {
  authenticateUser,
  changeUserPassword,
  createAppointment,
  createDepartment,
  createDoctor,
  createMedicalRecord,
  createPatient,
  createPayment,
  createPrescription,
  createReceptionist,
  createService,
  deleteDepartment,
  deleteDoctor,
  deletePatient,
  deleteReceptionist,
  deleteService,
  findDoctorById,
  findDoctorByUserId,
  findPatientById,
  findPatientByUserId,
  findUserById,
  getAvailableSlotsForDoctor,
  getDashboardOverview,
  getDoctorSchedule,
  getSystemSettings,
  initializeRepository,
  listAppointments,
  listAuditLogs,
  listDepartments,
  listDoctors,
  listMedicalRecords,
  listNotifications,
  listPatients,
  listPayments,
  listPrescriptions,
  listReceptionists,
  listServices,
  listUsers,
  markAllNotificationsRead,
  markNotificationRead,
  recordAudit,
  registerPatientUser,
  RepositoryError,
  rescheduleAppointment,
  updateAppointmentStatus,
  updateDepartment,
  updateDoctor,
  updateDoctorSchedule,
  updatePatient,
  updatePaymentStatus,
  updateSystemSettings,
  updateUserProfile,
  updateUserStatus,
} from './src/services/repository.ts';
import type { UserDTO, UserRole } from './src/types/hms.ts';
import {
  aiSummarizeSchema,
  appointmentCreateSchema,
  appointmentRescheduleSchema,
  appointmentStatusSchema,
  changePasswordSchema,
  departmentSchema,
  doctorSchema,
  doctorUpdateSchema,
  loginSchema,
  medicalRecordCreateSchema,
  patientSchema,
  patientUpdateSchema,
  paymentCreateSchema,
  prescriptionCreateSchema,
  receptionistSchema,
  registerPatientSchema,
  scheduleSchema,
  serviceSchema,
  systemSettingsSchema,
  updateProfileSchema,
} from './src/validators/schemas.ts';

interface AuthedRequest extends Request {
  user?: UserDTO;
  token?: string;
}

function asyncHandler(fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const user = await findUserById(payload.sub);
  if (!user || user.status !== 'ACTIVE') {
    res.status(401).json({ error: 'Account unavailable.' });
    return;
  }
  req.user = user;
  req.token = token;
  next();
}

function requireRole(...allowed: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowed.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}

async function startServer() {
  await initializeRepository();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Sanitize incoming JSON bodies against NoSQL operator injection
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      req.body = stripMongoOperators(req.body);
    }
    next();
  });

  const authLimiter = createRateLimiter(25, 60 * 1000);
  const aiLimiter = createRateLimiter(15, 60 * 1000);

  // ---------- PUBLIC HEALTH & DEPARTMENTS ----------
  app.get('/api/health', async (_req, res) => {
    const mode = getDatabaseMode();
    if (mode === 'mongodb') {
      try {
        const info = await verifyMongoConnection();
        res.json({
          status: 'ok',
          databaseMode: mode,
          databaseName: info.databaseName,
          collectionsCount: info.collections.length,
          collections: info.collections,
          timestamp: new Date().toISOString(),
        });
        return;
      } catch (err) {
        res.status(503).json({
          status: 'degraded',
          databaseMode: mode,
          error: err instanceof Error ? err.message : 'Database ping failed',
          timestamp: new Date().toISOString(),
        });
        return;
      }
    }
    res.json({ status: 'ok', databaseMode: mode, timestamp: new Date().toISOString() });
  });

  // ---------- AUTHENTICATION ----------
  app.post(
    '/api/auth/login',
    authLimiter,
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials format.' });
        return;
      }
      const user = await authenticateUser(parsed.data.email, parsed.data.password);
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const token = signSessionToken(user.id, user.role, user.email);
      await recordAudit({
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'AUTH_LOGIN',
        entityType: 'User',
        entityId: user.id,
        summary: `Signed in to MediCore HMS (${user.role})`,
      });
      res.json({ token, user });
    })
  );

  app.post(
    '/api/auth/register',
    authLimiter,
    asyncHandler(async (req, res) => {
      const parsed = registerPatientSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
        return;
      }
      const { user, patient } = await registerPatientUser(parsed.data);
      const token = signSessionToken(user.id, user.role, user.email);
      await recordAudit({
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'PATIENT_SELF_REGISTERED',
        entityType: 'Patient',
        entityId: patient.id,
        summary: `Patient ${patient.fullName} (${patient.patientCode}) registered`,
      });
      res.status(201).json({ token, user, patient });
    })
  );

  app.get(
    '/api/auth/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.user!;
      const [doctorProfile, patientProfile] = await Promise.all([
        user.role === 'DOCTOR' ? findDoctorByUserId(user.id) : Promise.resolve(null),
        user.role === 'PATIENT' ? findPatientByUserId(user.id) : Promise.resolve(null),
      ]);
      res.json({ user, doctorProfile, patientProfile });
    })
  );

  app.post(
    '/api/auth/logout',
    requireAuth,
    asyncHandler(async (req, res) => {
      if (req.token) revokeSessionToken(req.token);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/auth/change-password',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password payload.' });
        return;
      }
      await changeUserPassword(req.user!.id, parsed.data.currentPassword, parsed.data.newPassword);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'PASSWORD_CHANGED',
        entityType: 'User',
        entityId: req.user!.id,
        summary: 'Updated account password',
      });
      res.json({ ok: true });
    })
  );

  app.patch(
    '/api/auth/profile',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = updateProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
        return;
      }
      const user = await updateUserProfile(req.user!.id, parsed.data);
      res.json({ user });
    })
  );

  // ---------- DASHBOARD & GLOBAL SEARCH ----------
  app.get(
    '/api/dashboard/overview',
    requireAuth,
    asyncHandler(async (req, res) => {
      const data = await getDashboardOverview(req.user!);
      res.json(data);
    })
  );

  app.get(
    '/api/search',
    requireAuth,
    asyncHandler(async (req, res) => {
      const q = String(req.query.q || '').trim();
      if (!q) {
        res.json({ doctors: [], patients: [], appointments: [], departments: [] });
        return;
      }
      const user = req.user!;
      const [doctors, departments] = await Promise.all([
        listDoctors({ q }),
        listDepartments(),
      ]);

      let patients: Awaited<ReturnType<typeof listPatients>> = [];
      let appointments: Awaited<ReturnType<typeof listAppointments>> = [];

      if (user.role === 'ADMIN' || user.role === 'RECEPTIONIST') {
        [patients, appointments] = await Promise.all([
          listPatients({ q }),
          listAppointments({ q }),
        ]);
      } else if (user.role === 'DOCTOR') {
        const doc = await findDoctorByUserId(user.id);
        if (doc) {
          [patients, appointments] = await Promise.all([
            listPatients({ q, doctorId: doc.id }),
            listAppointments({ q, doctorId: doc.id }),
          ]);
        }
      } else if (user.role === 'PATIENT') {
        const pat = await findPatientByUserId(user.id);
        if (pat) {
          appointments = await listAppointments({ q, patientId: pat.id });
        }
      }

      res.json({
        doctors: doctors.slice(0, 6),
        patients: patients.slice(0, 6),
        appointments: appointments.slice(0, 6),
        departments: departments
          .filter((d) => d.name.toLowerCase().includes(q.toLowerCase()) || d.code.toLowerCase().includes(q.toLowerCase()))
          .slice(0, 5),
      });
    })
  );

  // ---------- DEPARTMENTS ----------
  app.get(
    '/api/departments',
    requireAuth,
    asyncHandler(async (_req, res) => {
      res.json(await listDepartments());
    })
  );

  app.post(
    '/api/departments',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      const parsed = departmentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid department data.' });
        return;
      }
      const created = await createDepartment(parsed.data);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'DEPARTMENT_CREATED',
        entityType: 'Department',
        entityId: created.id,
        summary: `Created department ${created.name} (${created.code})`,
      });
      res.status(201).json(created);
    })
  );

  app.patch(
    '/api/departments/:id',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      const parsed = departmentSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid department update.' });
        return;
      }
      const updated = await updateDepartment(String(req.params.id), parsed.data);
      res.json(updated);
    })
  );

  app.delete(
    '/api/departments/:id',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      await deleteDepartment(String(req.params.id));
      res.json({ ok: true });
    })
  );

  // ---------- DOCTORS & SCHEDULES ----------
  app.get(
    '/api/doctors',
    requireAuth,
    asyncHandler(async (req, res) => {
      const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
      const q = req.query.q ? String(req.query.q) : undefined;
      const availableOnly = req.query.availableOnly === 'true';
      res.json(await listDoctors({ departmentId, q, availableOnly }));
    })
  );

  app.get(
    '/api/doctors/:id/slots',
    requireAuth,
    asyncHandler(async (req, res) => {
      const date = String(req.query.date || new Date().toISOString().slice(0, 10));
      const slots = await getAvailableSlotsForDoctor(String(req.params.id), date);
      res.json({ date, slots });
    })
  );

  app.get(
    '/api/doctors/:id/schedule',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json(await getDoctorSchedule(String(req.params.id)));
    })
  );

  app.put(
    '/api/doctors/:id/schedule',
    requireAuth,
    requireRole('ADMIN', 'DOCTOR'),
    asyncHandler(async (req, res) => {
      const doctorId = String(req.params.id);
      if (req.user!.role === 'DOCTOR') {
        const selfDoc = await findDoctorByUserId(req.user!.id);
        if (!selfDoc || selfDoc.id !== doctorId) {
          res.status(403).json({ error: 'Doctors can only update their own schedule.' });
          return;
        }
      }
      const parsed = scheduleSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid schedule payload.' });
        return;
      }
      const updated = await updateDoctorSchedule(doctorId, parsed.data.weeklySlots);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'SCHEDULE_UPDATED',
        entityType: 'DoctorSchedule',
        entityId: doctorId,
        summary: `Updated weekly availability schedule for doctor ${doctorId}`,
      });
      res.json(updated);
    })
  );

  app.post(
    '/api/doctors',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      const parsed = doctorSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid doctor profile.' });
        return;
      }
      const created = await createDoctor(parsed.data);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'DOCTOR_CREATED',
        entityType: 'Doctor',
        entityId: created.id,
        summary: `Onboarded ${created.fullName} (${created.specialization})`,
      });
      res.status(201).json(created);
    })
  );

  app.patch(
    '/api/doctors/:id',
    requireAuth,
    requireRole('ADMIN', 'DOCTOR'),
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      if (req.user!.role === 'DOCTOR') {
        const selfDoc = await findDoctorByUserId(req.user!.id);
        if (!selfDoc || selfDoc.id !== id) {
          res.status(403).json({ error: 'Doctors may only update their own profile.' });
          return;
        }
      }
      const parsed = doctorUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid doctor update.' });
        return;
      }
      const updated = await updateDoctor(id, parsed.data);
      res.json(updated);
    })
  );

  app.delete(
    '/api/doctors/:id',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      await deleteDoctor(id);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'DOCTOR_DELETED',
        entityType: 'Doctor',
        entityId: id,
        summary: `Removed doctor profile ${id}`,
      });
      res.json({ ok: true });
    })
  );

  // ---------- PATIENTS ----------
  app.get(
    '/api/patients',
    requireAuth,
    asyncHandler(async (req, res) => {
      const q = req.query.q ? String(req.query.q) : undefined;
      const user = req.user!;
      if (user.role === 'ADMIN' || user.role === 'RECEPTIONIST') {
        res.json(await listPatients({ q }));
        return;
      }
      if (user.role === 'DOCTOR') {
        const doc = await findDoctorByUserId(user.id);
        res.json(doc ? await listPatients({ q, doctorId: doc.id }) : []);
        return;
      }
      res.json(await listPatients({ userId: user.id }));
    })
  );

  app.post(
    '/api/patients',
    requireAuth,
    requireRole('ADMIN', 'RECEPTIONIST'),
    asyncHandler(async (req, res) => {
      const parsed = patientSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid patient data.' });
        return;
      }
      const created = await createPatient(parsed.data);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'PATIENT_REGISTERED',
        entityType: 'Patient',
        entityId: created.id,
        summary: `Registered patient ${created.fullName} (${created.patientCode})`,
      });
      res.status(201).json(created);
    })
  );

  app.patch(
    '/api/patients/:id',
    requireAuth,
    requireRole('ADMIN', 'RECEPTIONIST', 'PATIENT'),
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      if (req.user!.role === 'PATIENT') {
        const pat = await findPatientByUserId(req.user!.id);
        if (!pat || pat.id !== id) {
          res.status(403).json({ error: 'Access denied.' });
          return;
        }
      }
      const parsed = patientUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid patient update.' });
        return;
      }
      res.json(await updatePatient(id, parsed.data));
    })
  );

  app.delete(
    '/api/patients/:id',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      await deletePatient(String(req.params.id));
      res.json({ ok: true });
    })
  );

  // ---------- RECEPTIONISTS & USERS ----------
  app.get(
    '/api/receptionists',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (_req, res) => {
      res.json(await listReceptionists());
    })
  );

  app.post(
    '/api/receptionists',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      const parsed = receptionistSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid receptionist data.' });
        return;
      }
      const created = await createReceptionist(parsed.data);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'RECEPTIONIST_CREATED',
        entityType: 'Receptionist',
        entityId: created.id,
        summary: `Added front-desk coordinator ${created.fullName} (${created.employeeCode})`,
      });
      res.status(201).json(created);
    })
  );

  app.delete(
    '/api/receptionists/:id',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      await deleteReceptionist(String(req.params.id));
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/users',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (_req, res) => {
      res.json(await listUsers());
    })
  );

  app.patch(
    '/api/users/:id/status',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      const status = req.body?.status;
      if (!['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(status)) {
        res.status(400).json({ error: 'Invalid status value.' });
        return;
      }
      const updated = await updateUserStatus(String(req.params.id), status);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'USER_STATUS_CHANGED',
        entityType: 'User',
        entityId: updated.id,
        summary: `Changed status of ${updated.fullName} to ${status}`,
      });
      res.json(updated);
    })
  );

  // ---------- APPOINTMENTS ----------
  app.get(
    '/api/appointments',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.user!;
      const status = req.query.status ? String(req.query.status) : undefined;
      const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
      const dateFrom = req.query.dateFrom ? String(req.query.dateFrom) : undefined;
      const dateTo = req.query.dateTo ? String(req.query.dateTo) : undefined;
      const q = req.query.q ? String(req.query.q) : undefined;

      if (user.role === 'DOCTOR') {
        const doc = await findDoctorByUserId(user.id);
        res.json(
          doc
            ? await listAppointments({ doctorId: doc.id, status, departmentId, dateFrom, dateTo, q })
            : []
        );
        return;
      }
      if (user.role === 'PATIENT') {
        const pat = await findPatientByUserId(user.id);
        res.json(
          pat
            ? await listAppointments({ patientId: pat.id, status, departmentId, dateFrom, dateTo, q })
            : []
        );
        return;
      }
      res.json(await listAppointments({ status, departmentId, dateFrom, dateTo, q }));
    })
  );

  app.post(
    '/api/appointments',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.user!;
      const body = { ...req.body };

      // Patients can only book for their own profile
      if (user.role === 'PATIENT') {
        const pat = await findPatientByUserId(user.id);
        if (!pat) {
          res.status(404).json({ error: 'Patient profile not found.' });
          return;
        }
        body.patientId = pat.id;
      }

      const parsed = appointmentCreateSchema.safeParse(body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid appointment request.' });
        return;
      }

      const created = await createAppointment(parsed.data);
      await recordAudit({
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'APPOINTMENT_BOOKED',
        entityType: 'Appointment',
        entityId: created.id,
        summary: `Booked ${created.appointmentCode} for ${created.patientName} with ${created.doctorName} (${created.appointmentDate} ${created.timeSlot})`,
      });
      res.status(201).json(created);
    })
  );

  app.patch(
    '/api/appointments/:id/status',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      const parsed = appointmentStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid status update.' });
        return;
      }

      const user = req.user!;
      const all = await listAppointments();
      const target = all.find((a) => a.id === id);
      if (!target) {
        res.status(404).json({ error: 'Appointment not found.' });
        return;
      }

      if (user.role === 'PATIENT') {
        const pat = await findPatientByUserId(user.id);
        if (!pat || pat.id !== target.patientId || parsed.data.status !== 'CANCELLED') {
          res.status(403).json({ error: 'Patients can only cancel their own appointments.' });
          return;
        }
      } else if (user.role === 'DOCTOR') {
        const doc = await findDoctorByUserId(user.id);
        if (!doc || doc.id !== target.doctorId) {
          res.status(403).json({ error: 'You can only update appointments assigned to you.' });
          return;
        }
      }

      const updated = await updateAppointmentStatus(id, parsed.data.status, parsed.data.notes);
      await recordAudit({
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: `APPOINTMENT_${parsed.data.status}`,
        entityType: 'Appointment',
        entityId: id,
        summary: `Updated ${target.appointmentCode} status to ${parsed.data.status}`,
      });
      res.json(updated);
    })
  );

  app.patch(
    '/api/appointments/:id/reschedule',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      const parsed = appointmentRescheduleSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reschedule details.' });
        return;
      }
      const user = req.user!;
      const all = await listAppointments();
      const target = all.find((a) => a.id === id);
      if (!target) {
        res.status(404).json({ error: 'Appointment not found.' });
        return;
      }

      if (user.role === 'PATIENT') {
        const pat = await findPatientByUserId(user.id);
        if (!pat || pat.id !== target.patientId) {
          res.status(403).json({ error: 'Access denied.' });
          return;
        }
      } else if (user.role === 'DOCTOR') {
        const doc = await findDoctorByUserId(user.id);
        if (!doc || doc.id !== target.doctorId) {
          res.status(403).json({ error: 'Access denied.' });
          return;
        }
      }

      const updated = await rescheduleAppointment(
        id,
        parsed.data.appointmentDate,
        parsed.data.timeSlot,
        parsed.data.reason
      );
      await recordAudit({
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'APPOINTMENT_RESCHEDULED',
        entityType: 'Appointment',
        entityId: id,
        summary: `Rescheduled ${target.appointmentCode} to ${parsed.data.appointmentDate} ${parsed.data.timeSlot}`,
      });
      res.json(updated);
    })
  );

  // ---------- MEDICAL RECORDS & PRESCRIPTIONS ----------
  app.get(
    '/api/medical-records',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.user!;
      const patientId = req.query.patientId ? String(req.query.patientId) : undefined;
      if (user.role === 'PATIENT') {
        const pat = await findPatientByUserId(user.id);
        res.json(pat ? await listMedicalRecords({ patientId: pat.id }) : []);
        return;
      }
      if (user.role === 'DOCTOR') {
        const doc = await findDoctorByUserId(user.id);
        if (!doc) {
          res.json([]);
          return;
        }
        // Doctor may view records for their patients
        const authorizedPatients = await listPatients({ doctorId: doc.id });
        const allowedIds = new Set(authorizedPatients.map((p) => p.id));
        const all = await listMedicalRecords({ patientId });
        res.json(all.filter((r) => r.doctorId === doc.id || allowedIds.has(r.patientId)));
        return;
      }
      if (user.role === 'RECEPTIONIST') {
        // Receptionists do not access sensitive clinical notes
        res.status(403).json({ error: 'Clinical notes are restricted to authorized medical staff and patients.' });
        return;
      }
      res.json(await listMedicalRecords({ patientId }));
    })
  );

  app.post(
    '/api/medical-records',
    requireAuth,
    requireRole('DOCTOR'),
    asyncHandler(async (req, res) => {
      const parsed = medicalRecordCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid clinical record.' });
        return;
      }
      const doc = await findDoctorByUserId(req.user!.id);
      if (!doc) {
        res.status(404).json({ error: 'Doctor profile not found.' });
        return;
      }
      const created = await createMedicalRecord(doc.id, parsed.data);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'MEDICAL_RECORD_CREATED',
        entityType: 'MedicalRecord',
        entityId: created.id,
        summary: `Added clinical encounter note ${created.recordCode} for ${created.patientName}`,
      });
      res.status(201).json(created);
    })
  );

  app.get(
    '/api/prescriptions',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.user!;
      const patientId = req.query.patientId ? String(req.query.patientId) : undefined;
      if (user.role === 'PATIENT') {
        const pat = await findPatientByUserId(user.id);
        res.json(pat ? await listPrescriptions({ patientId: pat.id }) : []);
        return;
      }
      if (user.role === 'DOCTOR') {
        const doc = await findDoctorByUserId(user.id);
        res.json(doc ? await listPrescriptions({ doctorId: doc.id, patientId }) : []);
        return;
      }
      if (user.role === 'RECEPTIONIST') {
        res.status(403).json({ error: 'Prescriptions are restricted to clinicians, admins, and the patient.' });
        return;
      }
      res.json(await listPrescriptions({ patientId }));
    })
  );

  app.post(
    '/api/prescriptions',
    requireAuth,
    requireRole('DOCTOR'),
    asyncHandler(async (req, res) => {
      const parsed = prescriptionCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid prescription.' });
        return;
      }
      const doc = await findDoctorByUserId(req.user!.id);
      if (!doc) {
        res.status(404).json({ error: 'Doctor profile not found.' });
        return;
      }
      const created = await createPrescription(doc.id, parsed.data);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'PRESCRIPTION_ISSUED',
        entityType: 'Prescription',
        entityId: created.id,
        summary: `Issued ${created.prescriptionCode} for ${created.patientName}`,
      });
      res.status(201).json(created);
    })
  );

  // ---------- AI-ASSISTED CLINICAL NOTE SUMMARIZATION ----------
  app.post(
    '/api/ai/summarize-note',
    requireAuth,
    requireRole('DOCTOR', 'ADMIN'),
    aiLimiter,
    asyncHandler(async (req, res) => {
      const settings = await getSystemSettings();
      if (!settings.enableAiNoteSummary) {
        res.status(403).json({ error: 'AI-assisted note summarization is disabled in System Settings.' });
        return;
      }
      const parsed = aiSummarizeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Provide clinical notes to summarize.' });
        return;
      }
      const summary = await summarizeClinicalNote(parsed.data);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'AI_NOTE_SUMMARIZED',
        entityType: 'MedicalRecord',
        entityId: 'draft',
        summary: 'Generated AI-assisted documentation summary for clinician notes',
      });
      res.json(summary);
    })
  );

  // ---------- PAYMENTS & SERVICES ----------
  app.get(
    '/api/payments',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.user!;
      if (user.role === 'PATIENT') {
        const pat = await findPatientByUserId(user.id);
        res.json(pat ? await listPayments(pat.id) : []);
        return;
      }
      res.json(await listPayments());
    })
  );

  app.post(
    '/api/payments',
    requireAuth,
    requireRole('ADMIN', 'RECEPTIONIST'),
    asyncHandler(async (req, res) => {
      const parsed = paymentCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment payload.' });
        return;
      }
      const created = await createPayment(parsed.data);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'PAYMENT_RECORDED',
        entityType: 'Payment',
        entityId: created.id,
        summary: `Recorded invoice ${created.invoiceNumber} ($${created.totalAmount}) for ${created.patientName}`,
      });
      res.status(201).json(created);
    })
  );

  app.patch(
    '/api/payments/:id/status',
    requireAuth,
    requireRole('ADMIN', 'RECEPTIONIST'),
    asyncHandler(async (req, res) => {
      const status = req.body?.status;
      if (!['PAID', 'PENDING', 'REFUNDED', 'VOID'].includes(status)) {
        res.status(400).json({ error: 'Invalid payment status.' });
        return;
      }
      const updated = await updatePaymentStatus(String(req.params.id), status);
      res.json(updated);
    })
  );

  app.get(
    '/api/services',
    requireAuth,
    asyncHandler(async (_req, res) => {
      res.json(await listServices());
    })
  );

  app.post(
    '/api/services',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      const parsed = serviceSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service data.' });
        return;
      }
      res.status(201).json(await createService(parsed.data));
    })
  );

  app.delete(
    '/api/services/:id',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      await deleteService(String(req.params.id));
      res.json({ ok: true });
    })
  );

  // ---------- NOTIFICATIONS, AUDIT, REPORTS & SETTINGS ----------
  app.get(
    '/api/notifications',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json(await listNotifications(req.user!.id));
    })
  );

  app.patch(
    '/api/notifications/:id/read',
    requireAuth,
    asyncHandler(async (req, res) => {
      await markNotificationRead(req.user!.id, String(req.params.id));
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/notifications/read-all',
    requireAuth,
    asyncHandler(async (req, res) => {
      await markAllNotificationsRead(req.user!.id);
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/audit-logs',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (_req, res) => {
      res.json(await listAuditLogs(80));
    })
  );

  app.get(
    '/api/reports/summary',
    requireAuth,
    requireRole('ADMIN', 'RECEPTIONIST'),
    asyncHandler(async (_req, res) => {
      const [appointments, payments, patients, doctors, departments] = await Promise.all([
        listAppointments(),
        listPayments(),
        listPatients(),
        listDoctors(),
        listDepartments(),
      ]);
      const revenuePaid = payments.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.totalAmount, 0);
      const revenuePending = payments.filter((p) => p.status === 'PENDING').reduce((s, p) => s + p.totalAmount, 0);
      res.json({
        generatedAt: new Date().toISOString(),
        totals: {
          patients: patients.length,
          doctors: doctors.length,
          departments: departments.length,
          appointments: appointments.length,
          completedAppointments: appointments.filter((a) => a.status === 'COMPLETED').length,
          cancelledAppointments: appointments.filter((a) => a.status === 'CANCELLED').length,
          revenuePaid: Number(revenuePaid.toFixed(2)),
          revenuePending: Number(revenuePending.toFixed(2)),
        },
        appointments,
        payments,
        patients,
      });
    })
  );

  app.get(
    '/api/settings',
    requireAuth,
    asyncHandler(async (_req, res) => {
      res.json(await getSystemSettings());
    })
  );

  app.patch(
    '/api/settings',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      const parsed = systemSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings.' });
        return;
      }
      const updated = await updateSystemSettings(parsed.data);
      await recordAudit({
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'SETTINGS_UPDATED',
        entityType: 'SystemSettings',
        entityId: 'default',
        summary: 'Updated hospital configuration settings',
      });
      res.json(updated);
    })
  );

  // ---------- ERROR HANDLER ----------
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof RepositoryError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('[MediCore API Error]', err);
    const message = err instanceof Error ? err.message : 'An unexpected server error occurred.';
    res.status(500).json({ error: message });
  });

  // ---------- VITE / STATIC FRONTEND ----------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Production build missing. Run npm run build.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`MediCore HMS server listening on http://0.0.0.0:${port} [${getDatabaseMode()}]`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MediCore HMS server:', err);
  process.exit(1);
});
