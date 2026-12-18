import React, { useEffect, useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2, Users } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';
import { apiRequest } from '../../lib/api.ts';
import type { DoctorDTO, PatientDTO } from '../../types/hms.ts';
import { Avatar, EmptyState, Modal, TableSkeleton } from '../ui/Primitives.tsx';

export function PatientsModule({
  onToast,
}: {
  onToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const { user } = useAuth();
  const [patients, setPatients] = useState<PatientDTO[]>([]);
  const [doctors, setDoctors] = useState<DoctorDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<PatientDTO | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    dateOfBirth: '1990-01-01',
    gender: 'Female' as PatientDTO['gender'],
    address: '',
    bloodGroup: 'O+' as PatientDTO['bloodGroup'],
    allergies: 'None reported',
    emergencyContactName: '',
    emergencyContactPhone: '',
    medicalHistorySummary: '',
    assignedDoctorId: '',
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pats, docs] = await Promise.all([
        apiRequest<PatientDTO[]>('/api/patients'),
        apiRequest<DoctorDTO[]>('/api/doctors'),
      ]);
      setPatients(pats);
      setDoctors(docs);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load patients.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return patients;
    const q = search.trim().toLowerCase();
    return patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.patientCode.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
    );
  }, [patients, search]);

  const canRegisterOrEdit = user?.role === 'ADMIN' || user?.role === 'RECEPTIONIST';

  const openAdd = () => {
    setEditingId(null);
    setForm({
      fullName: '',
      email: '',
      phone: '',
      dateOfBirth: '1990-01-01',
      gender: 'Female',
      address: '',
      bloodGroup: 'O+',
      allergies: 'None reported',
      emergencyContactName: '',
      emergencyContactPhone: '',
      medicalHistorySummary: 'No chronic conditions recorded.',
      assignedDoctorId: doctors[0]?.id || '',
    });
    setFormOpen(true);
  };

  const openEdit = (p: PatientDTO) => {
    setEditingId(p.id);
    setForm({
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
      assignedDoctorId: p.assignedDoctorId || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiRequest(`/api/patients/${editingId}`, { method: 'PATCH', body: form });
        onToast('Patient record updated.', 'success');
      } else {
        await apiRequest('/api/patients', { method: 'POST', body: form });
        onToast('New patient registered.', 'success');
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save patient.', 'error');
    }
  };

  const handleDelete = async (p: PatientDTO) => {
    try {
      await apiRequest(`/api/patients/${p.id}`, { method: 'DELETE' });
      onToast(`Removed ${p.fullName} (${p.patientCode}).`, 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to remove patient.', 'error');
    }
  };

  if (loading) return <TableSkeleton rows={5} cols={6} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Patient Registry</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {user?.role === 'DOCTOR'
              ? 'Showing patients assigned to your clinical panel.'
              : 'Secure patient demographics, blood groups, allergies, and emergency contacts.'}
          </p>
        </div>
        {canRegisterOrEdit && (
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium hover:bg-[#14325B] dark:hover:bg-teal-500 inline-flex items-center gap-2 shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Register Patient</span>
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by patient name, ID (MC-2026...), email, or phone..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No patient records found"
          description="Register a patient or adjust your search query."
          actionLabel={canRegisterOrEdit ? 'Register Patient' : undefined}
          onAction={canRegisterOrEdit ? openAdd : undefined}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                  <th className="py-3 px-4 font-medium">Patient ID</th>
                  <th className="py-3 px-4 font-medium">Full Name</th>
                  <th className="py-3 px-4 font-medium">Contact</th>
                  <th className="py-3 px-4 font-medium">DOB / Gender</th>
                  <th className="py-3 px-4 font-medium">Blood Group</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {p.patientCode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={p.fullName} size="sm" />
                        <span className="font-medium text-slate-900 dark:text-slate-100">{p.fullName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      <p>{p.phone}</p>
                      <p className="text-slate-400">{p.email}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {p.dateOfBirth} · {p.gender}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {p.bloodGroup}
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedPatient(p)}
                        className="font-medium text-teal-700 dark:text-teal-400 hover:underline"
                      >
                        View Chart
                      </button>
                      {canRegisterOrEdit && (
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                          aria-label={`Edit ${p.fullName}`}
                        >
                          <Edit2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                      {user?.role === 'ADMIN' && (
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="text-rose-600 dark:text-rose-400 hover:text-rose-800"
                          aria-label={`Delete ${p.fullName}`}
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Patient Chart Modal */}
      <Modal
        open={Boolean(selectedPatient)}
        onClose={() => setSelectedPatient(null)}
        title={selectedPatient?.fullName || ''}
        subtitle={`Patient ID: ${selectedPatient?.patientCode} · Registered ${selectedPatient?.registrationDate}`}
      >
        {selectedPatient && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-slate-500">Blood Group</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {selectedPatient.bloodGroup}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Date of Birth / Gender</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {selectedPatient.dateOfBirth} · {selectedPatient.gender}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Allergies</p>
                <p className="font-medium text-rose-700 dark:text-rose-400 mt-0.5">{selectedPatient.allergies}</p>
              </div>
              <div>
                <p className="text-slate-500">Emergency Contact</p>
                <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {selectedPatient.emergencyContactName} ({selectedPatient.emergencyContactPhone})
                </p>
              </div>
            </div>
            <div>
              <p className="font-semibold text-slate-700 dark:text-slate-300">Address</p>
              <p className="mt-1 text-slate-600 dark:text-slate-400">{selectedPatient.address}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-700 dark:text-slate-300">Medical History Summary</p>
              <p className="mt-1 text-slate-600 dark:text-slate-400 leading-relaxed">
                {selectedPatient.medicalHistorySummary}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Register / Edit Patient Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Patient Record' : 'Register New Patient'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
          <div>
            <label className="block font-medium mb-1">Full Name</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Email</label>
            <input
              type="email"
              required
              disabled={Boolean(editingId)}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Phone</label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Date of Birth</label>
            <input
              type="date"
              required
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Gender</label>
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value as PatientDTO['gender'] })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            >
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Blood Group</label>
            <select
              value={form.bloodGroup}
              onChange={(e) => setForm({ ...form, bloodGroup: e.target.value as PatientDTO['bloodGroup'] })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            >
              {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Unknown'].map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium mb-1">Address</label>
            <input
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Emergency Contact Name</label>
            <input
              required
              value={form.emergencyContactName}
              onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Emergency Contact Phone</label>
            <input
              required
              value={form.emergencyContactPhone}
              onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Known Allergies</label>
            <input
              value={form.allergies}
              onChange={(e) => setForm({ ...form, allergies: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Primary Attending Doctor</label>
            <select
              value={form.assignedDoctorId}
              onChange={(e) => setForm({ ...form, assignedDoctorId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            >
              <option value="">Unassigned</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>{d.fullName}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium mb-1">Medical History Summary</label>
            <textarea
              rows={2}
              value={form.medicalHistorySummary}
              onChange={(e) => setForm({ ...form, medicalHistorySummary: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium">
              {editingId ? 'Save Changes' : 'Register Patient'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
