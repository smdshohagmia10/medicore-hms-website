import React, { useEffect, useState } from 'react';
import { BedDouble, Building2, Database, Download, FlaskConical, KeyRound, Pill, Printer, Shield } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';
import { apiRequest, downloadCsv } from '../../lib/api.ts';
import type {
  AppointmentDTO,
  AuditLogDTO,
  PatientDTO,
  PaymentDTO,
  SystemSettingsDTO,
} from '../../types/hms.ts';
import { MetricCard, TableSkeleton } from '../ui/Primitives.tsx';

export function ReportsAuditModule({
  onToast,
}: {
  onToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<{
    generatedAt: string;
    totals: {
      patients: number;
      doctors: number;
      departments: number;
      appointments: number;
      completedAppointments: number;
      cancelledAppointments: number;
      revenuePaid: number;
      revenuePending: number;
    };
    appointments: AppointmentDTO[];
    payments: PaymentDTO[];
    patients: PatientDTO[];
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogDTO[]>([]);
  const [dbMode, setDbMode] = useState<string>('local-store');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rep, health] = await Promise.all([
        apiRequest<NonNullable<typeof report>>('/api/reports/summary'),
        apiRequest<{ databaseMode: string }>('/api/health'),
      ]);
      setReport(rep);
      setDbMode(health.databaseMode);
      if (user?.role === 'ADMIN') {
        const logs = await apiRequest<AuditLogDTO[]>('/api/audit-logs');
        setAuditLogs(logs);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load reports.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user?.role]);

  if (loading || !report) return <TableSkeleton rows={6} cols={4} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Hospital Operations Reports & Audit Log
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Export CSV datasets, print executive summaries, and review compliance audit records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'medicore-appointments.csv',
                report.appointments.map((a) => ({
                  Code: a.appointmentCode,
                  Date: a.appointmentDate,
                  Slot: a.timeSlot,
                  Patient: a.patientName,
                  Doctor: a.doctorName,
                  Department: a.departmentName,
                  Status: a.status,
                  Fee: a.consultationFee,
                }))
              )
            }
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Appointments CSV</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'medicore-payments.csv',
                report.payments.map((p) => ({
                  Invoice: p.invoiceNumber,
                  Patient: p.patientName,
                  Service: p.serviceDescription,
                  Method: p.method,
                  Total: p.totalAmount,
                  Status: p.status,
                }))
              )
            }
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Payments CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Completed Visits" value={report.totals.completedAppointments} subtext={`Out of ${report.totals.appointments} total`} icon={Shield} />
        <MetricCard label="Paid Revenue" value={`$${report.totals.revenuePaid.toFixed(2)}`} subtext="Settled invoices" icon={Database} />
        <MetricCard label="Pending Receivables" value={`$${report.totals.revenuePending.toFixed(2)}`} subtext="Awaiting settlement" icon={Database} />
        <MetricCard label="Storage Engine" value={dbMode === 'mongodb' ? 'MongoDB' : 'Local Store'} subtext="Mongoose ODM active" icon={Database} />
      </div>

      {/* Future-Ready Enterprise Extension Blueprint */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Modular Extension Readiness
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Core EHR, scheduling, and billing interfaces are cleanly decoupled to support upcoming hospital modules:
        </p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
            <Pill className="w-4 h-4 text-teal-600 mb-2" />
            <p className="font-semibold text-slate-900 dark:text-slate-100">Pharmacy & Inventory</p>
            <p className="mt-1 text-slate-500">Linked to Prescription codes (`RX-*`) for dispensing & stock alerts.</p>
          </div>
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
            <FlaskConical className="w-4 h-4 text-teal-600 mb-2" />
            <p className="font-semibold text-slate-900 dark:text-slate-100">Laboratory Diagnostics</p>
            <p className="mt-1 text-slate-500">Connects to `HospitalService` (`Laboratory`) and `MedicalRecord` charts.</p>
          </div>
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
            <BedDouble className="w-4 h-4 text-teal-600 mb-2" />
            <p className="font-semibold text-slate-900 dark:text-slate-100">Inpatient Bed & Ward</p>
            <p className="mt-1 text-slate-500">Extends `Department` floor wings and patient admission encounters.</p>
          </div>
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
            <Building2 className="w-4 h-4 text-teal-600 mb-2" />
            <p className="font-semibold text-slate-900 dark:text-slate-100">Multi-Branch Operations</p>
            <p className="mt-1 text-slate-500">Scoped via `activeBranchName` in system configuration and audit trails.</p>
          </div>
        </div>
      </div>

      {user?.role === 'ADMIN' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Immutable Security & Audit Log</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 bg-slate-50/70 dark:bg-slate-950/50">
                  <th className="py-2.5 px-4 font-medium">Timestamp</th>
                  <th className="py-2.5 px-4 font-medium">Actor</th>
                  <th className="py-2.5 px-4 font-medium">Action</th>
                  <th className="py-2.5 px-4 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {log.actorName} <span className="font-mono text-slate-400">({log.actorRole})</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-teal-700 dark:text-teal-400 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function SettingsModule({
  onToast,
}: {
  onToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const { user, refreshProfile } = useAuth();
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
  });
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [sysForm, setSysForm] = useState<SystemSettingsDTO | null>(null);
  const [dbMode, setDbMode] = useState('local-store');

  useEffect(() => {
    Promise.all([
      apiRequest<SystemSettingsDTO>('/api/settings'),
      apiRequest<{ databaseMode: string }>('/api/health'),
    ])
      .then(([s, h]) => {
        setSysForm(s);
        setDbMode(h.databaseMode);
      })
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/profile', { method: 'PATCH', body: profileForm });
      await refreshProfile();
      onToast('Profile updated.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update profile.', 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/change-password', { method: 'POST', body: pwForm });
      setPwForm({ currentPassword: '', newPassword: '' });
      onToast('Password changed securely.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Password change failed.', 'error');
    }
  };

  const handleSaveSystem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sysForm) return;
    try {
      const updated = await apiRequest<SystemSettingsDTO>('/api/settings', { method: 'PATCH', body: sysForm });
      setSysForm(updated);
      onToast('Hospital system settings saved.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save system settings.', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Account & Hospital Configuration
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Manage your personal profile, security credentials, and hospital-wide settings.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Profile Card */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Profile Details</h2>
          <div>
            <label className="block font-medium mb-1">Full Name</label>
            <input
              required
              value={profileForm.fullName}
              onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Phone Number</label>
            <input
              required
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium">
            Save Profile
          </button>
        </form>

        {/* Change Password Card */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-teal-600" />
            <span>Change Password</span>
          </h2>
          <div>
            <label className="block font-medium mb-1">Current Password</label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">New Password (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium">
            Update Password
          </button>
        </form>
      </div>

      {/* System Settings (Admin) */}
      {user?.role === 'ADMIN' && sysForm && (
        <form
          onSubmit={handleSaveSystem}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Hospital System Settings
            </h2>
            <span className="font-mono text-slate-500">
              Database: {dbMode === 'mongodb' ? 'MongoDB (Mongoose)' : 'Local Persistent Store'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-medium mb-1">Hospital Name</label>
              <input
                required
                value={sysForm.hospitalName}
                onChange={(e) => setSysForm({ ...sysForm, hospitalName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Active Branch</label>
              <input
                required
                value={sysForm.activeBranchName}
                onChange={(e) => setSysForm({ ...sysForm, activeBranchName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Tax Rate (%)</label>
              <input
                type="number"
                min={0}
                max={40}
                value={sysForm.taxRatePercent}
                onChange={(e) => setSysForm({ ...sysForm, taxRatePercent: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Default Slot Length (minutes)</label>
              <input
                type="number"
                min={10}
                max={120}
                value={sysForm.defaultSlotMinutes}
                onChange={(e) => setSysForm({ ...sysForm, defaultSlotMinutes: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sysForm.allowPatientSelfBooking}
                onChange={(e) => setSysForm({ ...sysForm, allowPatientSelfBooking: e.target.checked })}
              />
              <span>Allow patient self-service booking</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sysForm.enableAiNoteSummary}
                onChange={(e) => setSysForm({ ...sysForm, enableAiNoteSummary: e.target.checked })}
              />
              <span>Enable AI-assisted clinical note summarization</span>
            </label>
          </div>

          <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium">
            Save System Settings
          </button>
        </form>
      )}
    </div>
  );
}
