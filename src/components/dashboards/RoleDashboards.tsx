import React, { useEffect, useState } from 'react';
import {
  Activity,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  Plus,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { useLocale } from '../../hooks/useLocale.tsx';
import { apiRequest } from '../../lib/api.ts';
import type {
  AppointmentDTO,
  DashboardOverviewDTO,
  DoctorDTO,
  PaymentDTO,
  PrescriptionDTO,
} from '../../types/hms.ts';
import type { NavSection } from '../layout/AppShell.tsx';
import { Avatar, EmptyState, MetricCard, StatusIndicator, TableSkeleton } from '../ui/Primitives.tsx';

export function RoleDashboard({
  onNavigate,
  onToast,
}: {
  onNavigate: (section: NavSection) => void;
  onToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const { user, doctorProfile, patientProfile, refreshProfile } = useAuth();
  const { tr } = useLocale();
  const [overview, setOverview] = useState<DashboardOverviewDTO | null>(null);
  const [doctors, setDoctors] = useState<DoctorDTO[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionDTO[]>([]);
  const [payments, setPayments] = useState<PaymentDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ov, docs] = await Promise.all([
        apiRequest<DashboardOverviewDTO>('/api/dashboard/overview'),
        apiRequest<DoctorDTO[]>('/api/doctors'),
      ]);
      setOverview(ov);
      setDoctors(docs);

      if (user?.role === 'PATIENT') {
        const [rxs, pays] = await Promise.all([
          apiRequest<PrescriptionDTO[]>('/api/prescriptions'),
          apiRequest<PaymentDTO[]>('/api/payments'),
        ]);
        setPrescriptions(rxs);
        setPayments(pays);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const handleAppointmentStatus = async (id: string, status: AppointmentDTO['status']) => {
    try {
      await apiRequest(`/api/appointments/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      onToast(`Appointment updated to ${status.replace('_', ' ').toLowerCase()}.`, 'success');
      await loadData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update status.', 'error');
    }
  };

  const handleToggleDoctorAvailability = async () => {
    if (!doctorProfile) return;
    try {
      await apiRequest(`/api/doctors/${doctorProfile.id}`, {
        method: 'PATCH',
        body: { isAvailable: !doctorProfile.isAvailable },
      });
      await refreshProfile();
      await loadData();
      onToast(
        `Availability set to ${!doctorProfile.isAvailable ? 'Available' : 'Unavailable'}.`,
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to toggle availability.', 'error');
    }
  };

  if (loading || !overview || !user) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
        <TableSkeleton rows={5} cols={5} />
      </div>
    );
  }

  const { kpis } = overview;

  // ---------------- ADMIN DASHBOARD ----------------
  if (user.role === 'ADMIN') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Hospital Operations Overview
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Executive summary across clinical departments, outpatient throughput, and revenue.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Manage Schedule
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium hover:bg-[#14325B] dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
            >
              Generate Reports
            </button>
          </div>
        </div>

        {/* 6 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <MetricCard label={tr('totalPatients')} value={kpis.totalPatients} subtext="Registered EHR profiles" icon={Users} />
          <MetricCard label={tr('totalDoctors')} value={kpis.totalDoctors} subtext={`${kpis.availableDoctors} available today`} icon={Stethoscope} />
          <MetricCard label={tr('totalAppointments')} value={kpis.totalAppointments} subtext="All scheduled encounters" icon={Calendar} />
          <MetricCard label={tr('todayAppointments')} value={kpis.todayAppointments} subtext={`${kpis.checkedInCount} checked in`} icon={Clock} />
          <MetricCard label={tr('pendingAppointments')} value={kpis.pendingAppointments} subtext="Awaiting confirmation" icon={Activity} />
          <MetricCard
            label={tr('monthlyRevenue')}
            value={`$${kpis.monthlyRevenue.toLocaleString()}`}
            subtext="Billed & collected"
            icon={DollarSign}
          />
        </div>

        {/* Analytics Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Patient Growth & Outpatient Visits
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">6-month clinical volume trajectory</p>
              </div>
              <span className="text-xs font-mono text-teal-700 dark:text-teal-400">Jul – Dec 2026</span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={overview.patientGrowth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#64748b" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="visits"
                    name="Outpatient Visits"
                    stroke="#0D9488"
                    fill="#0D9488"
                    fillOpacity={0.14}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="patients"
                    name="Active Patients"
                    stroke="#0B1F3A"
                    fill="#0B1F3A"
                    fillOpacity={0.08}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Monthly Revenue Analytics
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Billed vs. collected ($) </p>
              </div>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overview.revenueAnalytics}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#64748b" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                  />
                  <Bar dataKey="revenue" name="Total Billed" fill="#0B1F3A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="collected" name="Collected" fill="#0D9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Appointment Distribution + Recent Appointments & Audit */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent Appointments</h2>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                View all →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                    <th className="py-2.5 px-4 font-medium">Code</th>
                    <th className="py-2.5 px-4 font-medium">Patient</th>
                    <th className="py-2.5 px-4 font-medium">Clinician</th>
                    <th className="py-2.5 px-4 font-medium">Schedule</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {overview.recentAppointments.map((apt) => (
                    <tr key={apt.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">{apt.appointmentCode}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{apt.patientName}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {apt.doctorName} · {apt.departmentName}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                        {apt.appointmentDate} {apt.timeSlot}
                      </td>
                      <td className="py-3 px-4">
                        <StatusIndicator status={apt.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        {apt.status === 'PENDING' ? (
                          <button
                            type="button"
                            onClick={() => handleAppointmentStatus(apt.id, 'APPROVED')}
                            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                          >
                            Approve
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onNavigate('appointments')}
                            className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
                          >
                            Manage
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent Audit Activity</h2>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                Full log →
              </button>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {overview.recentActivities.map((act) => (
                <div key={act.id} className="px-5 py-3 text-xs">
                  <p className="font-medium text-slate-900 dark:text-slate-100">{act.summary}</p>
                  <p className="mt-1 text-slate-500 dark:text-slate-400 font-mono">
                    {act.actorName} · {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- DOCTOR DASHBOARD ----------------
  if (user.role === 'DOCTOR') {
    const today = new Date().toISOString().slice(0, 10);
    const todayQueue = overview.recentAppointments.filter((a) => a.appointmentDate === today);

    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar src={doctorProfile?.avatarUrl || user.avatarUrl} name={user.fullName} size="xl" />
            <div>
              <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{user.fullName}</h1>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {doctorProfile?.departmentName || 'Clinical'} · {doctorProfile?.specialization} · Room{' '}
                <span className="font-mono">{doctorProfile?.roomNumber || 'OPD-1'}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {doctorProfile && (
              <button
                type="button"
                onClick={handleToggleDoctorAvailability}
                className={`px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  doctorProfile.isAvailable
                    ? 'border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Status: {doctorProfile.isAvailable ? 'Available for Booking' : 'Paused / Unavailable'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('clinical')}
              className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium hover:bg-[#14325B] dark:hover:bg-teal-500 transition-colors"
            >
              Add Note / Prescription
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard label="Assigned Patients" value={kpis.totalPatients} subtext="Authorized clinical panel" icon={Users} />
          <MetricCard label="Today's Consultations" value={kpis.todayAppointments} subtext={`${kpis.checkedInCount} checked in`} icon={Clock} />
          <MetricCard label="Pending Requests" value={kpis.pendingAppointments} subtext="Awaiting doctor confirmation" icon={Calendar} />
          <MetricCard label="Total Encounters" value={kpis.totalAppointments} subtext="Scheduled & historical" icon={FileText} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Today's Consultation Queue ({today})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Review checked-in patients, update visit status, and open clinical documentation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              Full Schedule →
            </button>
          </div>

          {todayQueue.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No consultations scheduled for today. View upcoming appointments in the Appointments tab.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                    <th className="py-2.5 px-4 font-medium">Time</th>
                    <th className="py-2.5 px-4 font-medium">Patient</th>
                    <th className="py-2.5 px-4 font-medium">Visit Type</th>
                    <th className="py-2.5 px-4 font-medium">Reason</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Clinical Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {todayQueue.map((apt) => (
                    <tr key={apt.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono font-medium text-slate-900 dark:text-slate-100">
                        {apt.timeSlot}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{apt.patientName}</span>
                        <span className="ml-2 font-mono text-slate-400">{apt.patientCode}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{apt.visitType}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">{apt.reason}</td>
                      <td className="py-3 px-4">
                        <StatusIndicator status={apt.status} />
                      </td>
                      <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                        {apt.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => handleAppointmentStatus(apt.id, 'APPROVED')}
                            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                          >
                            Approve
                          </button>
                        )}
                        {['APPROVED', 'CHECKED_IN'].includes(apt.status) && (
                          <button
                            type="button"
                            onClick={() => handleAppointmentStatus(apt.id, 'COMPLETED')}
                            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                          >
                            Complete Visit
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigate('clinical')}
                          className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:underline"
                        >
                          Open EMR
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------- RECEPTIONIST DASHBOARD ----------------
  if (user.role === 'RECEPTIONIST') {
    const today = new Date().toISOString().slice(0, 10);
    const todayList = overview.recentAppointments.filter((a) => a.appointmentDate === today);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Front-Desk Check-In & Queue Desk
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Register patients, confirm walk-ins, assign check-in queue numbers, and process consultation invoices.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('patients')}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{tr('registerPatient')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium hover:bg-[#14325B] dark:hover:bg-teal-500 inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tr('bookAppointment')}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard label="Today's Visits" value={kpis.todayAppointments} subtext="Scheduled for today" icon={Calendar} />
          <MetricCard label="Checked-In Queue" value={kpis.checkedInCount} subtext="Waiting for clinician" icon={UserCheck} />
          <MetricCard label="Pending Confirmation" value={kpis.pendingAppointments} subtext="Needs front-desk review" icon={Clock} />
          <MetricCard label="Available Specialists" value={kpis.availableDoctors} subtext={`Out of ${kpis.totalDoctors} physicians`} icon={Stethoscope} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Today's Front-Desk Queue ({today})
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                All Appointments →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                    <th className="py-2.5 px-4 font-medium">Queue / Time</th>
                    <th className="py-2.5 px-4 font-medium">Patient</th>
                    <th className="py-2.5 px-4 font-medium">Doctor</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Desk Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {(todayList.length ? todayList : overview.recentAppointments).map((apt) => (
                    <tr key={apt.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono">
                        {apt.queueNumber ? `#${apt.queueNumber} · ` : ''}
                        {apt.timeSlot}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                        {apt.patientName} <span className="text-slate-400 font-mono">({apt.patientCode})</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{apt.doctorName}</td>
                      <td className="py-3 px-4">
                        <StatusIndicator status={apt.status} />
                      </td>
                      <td className="py-3 px-4 text-right space-x-2.5 whitespace-nowrap">
                        {apt.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => handleAppointmentStatus(apt.id, 'APPROVED')}
                            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                          >
                            Approve
                          </button>
                        )}
                        {['PENDING', 'APPROVED'].includes(apt.status) && (
                          <button
                            type="button"
                            onClick={() => handleAppointmentStatus(apt.id, 'CHECKED_IN')}
                            className="text-xs font-medium text-[#0B1F3A] dark:text-cyan-400 hover:underline"
                          >
                            Check In
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Doctor Availability</h2>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {doctors.map((doc) => (
                <div key={doc.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={doc.avatarUrl} name={doc.fullName} size="sm" />
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{doc.fullName}</p>
                      <p className="text-slate-500 truncate">{doc.departmentName} · Room {doc.roomNumber}</p>
                    </div>
                  </div>
                  <StatusIndicator status={doc.isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- PATIENT DASHBOARD ----------------
  const unpaidCount = payments.filter((p) => p.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Welcome, {user.fullName}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Patient ID <span className="font-mono">{patientProfile?.patientCode || 'MC-2026'}</span> · Blood Group{' '}
            <span className="font-mono">{patientProfile?.bloodGroup || 'O+'}</span> · Allergies:{' '}
            {patientProfile?.allergies || 'None reported'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium hover:bg-[#14325B] dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
        >
          {tr('bookAppointment')}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="My Appointments" value={kpis.totalAppointments} subtext={`${kpis.todayAppointments} scheduled today`} icon={Calendar} />
        <MetricCard label="Active Prescriptions" value={prescriptions.length} subtext="Issued by clinicians" icon={FileText} />
        <MetricCard label="Pending Invoices" value={unpaidCount} subtext={`${payments.length} total billing records`} icon={CreditCard} />
        <MetricCard label="Specialists Available" value={kpis.availableDoctors} subtext="Ready for booking" icon={Stethoscope} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">My Appointments</h2>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              Book or Manage →
            </button>
          </div>
          {overview.recentAppointments.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Calendar}
                title="No appointments scheduled"
                description="Book a consultation with one of our board-certified specialists."
                actionLabel="Book Appointment"
                onAction={() => onNavigate('appointments')}
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {overview.recentAppointments.map((apt) => (
                <div key={apt.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {apt.doctorName} · {apt.departmentName}
                    </p>
                    <p className="mt-0.5 text-slate-500 font-mono">
                      {apt.appointmentCode} · {apt.appointmentDate} at {apt.timeSlot}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusIndicator status={apt.status} />
                    {['PENDING', 'APPROVED'].includes(apt.status) && (
                      <button
                        type="button"
                        onClick={() => handleAppointmentStatus(apt.id, 'CANCELLED')}
                        className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent Prescriptions</h2>
            <button
              type="button"
              onClick={() => onNavigate('clinical')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              View Records →
            </button>
          </div>
          {prescriptions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No prescriptions issued yet.</div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {prescriptions.slice(0, 4).map((rx) => (
                <div key={rx.id} className="px-5 py-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{rx.diagnosis}</span>
                    <span className="font-mono text-slate-500">{rx.prescriptionCode}</span>
                  </div>
                  <p className="mt-1 text-slate-500">
                    {rx.doctorName} · {rx.medications.length} medication(s)
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
