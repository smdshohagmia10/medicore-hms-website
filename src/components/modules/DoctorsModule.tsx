import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Edit2, Plus, Search, Stethoscope, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';
import { apiRequest } from '../../lib/api.ts';
import type { DepartmentDTO, DoctorDTO, DoctorScheduleDTO, DoctorScheduleSlot } from '../../types/hms.ts';
import { Avatar, EmptyState, Modal, StatusIndicator, TableSkeleton } from '../ui/Primitives.tsx';

export function DoctorsModule({
  onToast,
}: {
  onToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const { user, doctorProfile } = useAuth();
  const [doctors, setDoctors] = useState<DoctorDTO[]>([]);
  const [departments, setDepartments] = useState<DepartmentDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  // View Details Modal
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorDTO | null>(null);

  // Add/Edit Modal (Admin)
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    departmentId: '',
    specialization: '',
    qualification: '',
    experienceYears: 5,
    consultationFee: 150,
    biography: '',
    roomNumber: '',
    isAvailable: true,
    status: 'ACTIVE' as DoctorDTO['status'],
  });

  // Schedule Editor Modal
  const [scheduleDoctor, setScheduleDoctor] = useState<DoctorDTO | null>(null);
  const [weeklySlots, setWeeklySlots] = useState<DoctorScheduleSlot[]>([]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [docs, depts] = await Promise.all([
        apiRequest<DoctorDTO[]>('/api/doctors'),
        apiRequest<DepartmentDTO[]>('/api/departments'),
      ]);
      setDoctors(docs);
      setDepartments(depts);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load doctors.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredDoctors = useMemo(() => {
    return doctors.filter((d) => {
      if (deptFilter && d.departmentId !== deptFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          d.fullName.toLowerCase().includes(q) ||
          d.specialization.toLowerCase().includes(q) ||
          (d.departmentName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [doctors, deptFilter, search]);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      fullName: '',
      email: '',
      phone: '',
      password: '',
      departmentId: departments[0]?.id || '',
      specialization: '',
      qualification: 'MD',
      experienceYears: 8,
      consultationFee: 160,
      biography: '',
      roomNumber: 'C-101',
      isAvailable: true,
      status: 'ACTIVE',
    });
    setFormOpen(true);
  };

  const openEdit = (doc: DoctorDTO) => {
    setEditingId(doc.id);
    setForm({
      fullName: doc.fullName,
      email: doc.email,
      phone: doc.phone,
      password: '',
      departmentId: doc.departmentId,
      specialization: doc.specialization,
      qualification: doc.qualification,
      experienceYears: doc.experienceYears,
      consultationFee: doc.consultationFee,
      biography: doc.biography,
      roomNumber: doc.roomNumber,
      isAvailable: doc.isAvailable,
      status: doc.status,
    });
    setFormOpen(true);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        const { password: _ignored, ...updateBody } = form;
        await apiRequest(`/api/doctors/${editingId}`, { method: 'PATCH', body: updateBody });
        onToast('Doctor profile updated.', 'success');
      } else {
        await apiRequest('/api/doctors', {
          method: 'POST',
          body: { ...form, password: form.password || undefined },
        });
        onToast('Doctor onboarded with default clinic schedule.', 'success');
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save doctor.', 'error');
    }
  };

  const handleDeleteDoctor = async (doc: DoctorDTO) => {
    try {
      await apiRequest(`/api/doctors/${doc.id}`, { method: 'DELETE' });
      onToast(`Removed ${doc.fullName} from active directory.`, 'success');
      await loadData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to delete doctor.', 'error');
    }
  };

  const openScheduleEditor = async (doc: DoctorDTO) => {
    try {
      const sch = await apiRequest<DoctorScheduleDTO>(`/api/doctors/${doc.id}/schedule`);
      setWeeklySlots(sch.weeklySlots);
      setScheduleDoctor(doc);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load doctor schedule.', 'error');
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleDoctor) return;
    try {
      await apiRequest(`/api/doctors/${scheduleDoctor.id}/schedule`, {
        method: 'PUT',
        body: { weeklySlots },
      });
      setScheduleDoctor(null);
      onToast('Weekly consultation hours saved.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update schedule.', 'error');
    }
  };

  if (loading) return <TableSkeleton rows={5} cols={5} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Medical Staff & Clinic Schedules
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Specialist directory, consultation fees, qualifications, and weekly slot rosters.
          </p>
        </div>
        {user?.role === 'ADMIN' && (
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium hover:bg-[#14325B] dark:hover:bg-teal-500 inline-flex items-center gap-2 shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Doctor</span>
          </button>
        )}
      </div>

      {/* Search & Department Filter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by doctor name, specialty, or department..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>

      {filteredDoctors.length === 0 ? (
        <EmptyState
          icon={Stethoscope}
          title="No doctors match your search"
          description="Try clearing filters or onboarding a specialist."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredDoctors.map((doc) => {
            const canEditSchedule = user?.role === 'ADMIN' || (user?.role === 'DOCTOR' && doctorProfile?.id === doc.id);
            return (
              <div
                key={doc.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Avatar src={doc.avatarUrl} name={doc.fullName} size="lg" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {doc.fullName}
                        </h3>
                        <p className="text-xs text-teal-700 dark:text-teal-400 truncate">
                          {doc.departmentName} · Room {doc.roomNumber}
                        </p>
                      </div>
                    </div>
                    <StatusIndicator status={doc.isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'} />
                  </div>

                  <p className="mt-3 text-xs font-medium text-slate-800 dark:text-slate-200">{doc.specialization}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {doc.biography}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                    <span>{doc.experienceYears} yrs experience · {doc.qualification}</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      ${doc.consultationFee}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedDoctor(doc)}
                    className="font-medium text-slate-700 dark:text-slate-300 hover:underline"
                  >
                    View Profile
                  </button>
                  <div className="flex items-center gap-3">
                    {canEditSchedule && (
                      <button
                        type="button"
                        onClick={() => openScheduleEditor(doc)}
                        className="inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-400 hover:underline"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>Schedule</span>
                      </button>
                    )}
                    {user?.role === 'ADMIN' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(doc)}
                          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                          aria-label={`Edit ${doc.fullName}`}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoctor(doc)}
                          className="text-rose-600 dark:text-rose-400 hover:text-rose-800"
                          aria-label={`Delete ${doc.fullName}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Doctor Details Modal */}
      <Modal
        open={Boolean(selectedDoctor)}
        onClose={() => setSelectedDoctor(null)}
        title={selectedDoctor?.fullName || ''}
        subtitle={`${selectedDoctor?.departmentName} · ${selectedDoctor?.specialization}`}
      >
        {selectedDoctor && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-4">
              <Avatar src={selectedDoctor.avatarUrl} name={selectedDoctor.fullName} size="xl" />
              <div className="space-y-1">
                <p className="font-medium text-slate-900 dark:text-slate-100">{selectedDoctor.qualification}</p>
                <p className="text-slate-500">{selectedDoctor.email} · {selectedDoctor.phone}</p>
                <StatusIndicator status={selectedDoctor.isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'} />
              </div>
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{selectedDoctor.biography}</p>
            <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-slate-500">Experience</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {selectedDoctor.experienceYears} years
                </p>
              </div>
              <div>
                <p className="text-slate-500">Consultation Fee</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                  ${selectedDoctor.consultationFee}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Suite / Room</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {selectedDoctor.roomNumber}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add/Edit Doctor Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Doctor Profile' : 'Onboard New Doctor'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveDoctor} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
          <div>
            <label className="block font-medium mb-1">Full Name</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Dr. Samuel Reyes"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Department</label>
            <select
              required
              value={form.departmentId}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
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
          {!editingId && (
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Initial Account Password (optional, default Doctor@2026)</label>
              <input
                type="password"
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
          )}
          <div>
            <label className="block font-medium mb-1">Specialization</label>
            <input
              required
              value={form.specialization}
              onChange={(e) => setForm({ ...form, specialization: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Qualifications</label>
            <input
              required
              value={form.qualification}
              onChange={(e) => setForm({ ...form, qualification: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Experience (Years)</label>
            <input
              type="number"
              min={0}
              max={70}
              required
              value={form.experienceYears}
              onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Consultation Fee ($)</label>
            <input
              type="number"
              min={0}
              required
              value={form.consultationFee}
              onChange={(e) => setForm({ ...form, consultationFee: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Clinic Room</label>
            <input
              required
              value={form.roomNumber}
              onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="flex items-center gap-3 pt-5">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isAvailable}
                onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
                className="rounded"
              />
              <span>Available for new bookings</span>
            </label>
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium mb-1">Clinical Biography</label>
            <textarea
              required
              rows={3}
              value={form.biography}
              onChange={(e) => setForm({ ...form, biography: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium">
              {editingId ? 'Save Changes' : 'Create Doctor'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Weekly Schedule Editor Modal */}
      <Modal
        open={Boolean(scheduleDoctor)}
        onClose={() => setScheduleDoctor(null)}
        title={`Weekly Schedule · ${scheduleDoctor?.fullName || ''}`}
        subtitle="Configure clinic working hours, slot duration, and daily break intervals"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveSchedule} className="space-y-3 text-xs">
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {weeklySlots.map((slot, idx) => (
              <div key={slot.dayOfWeek} className="p-3 grid grid-cols-2 sm:grid-cols-6 gap-2 items-center">
                <label className="inline-flex items-center gap-2 font-medium col-span-2 sm:col-span-1">
                  <input
                    type="checkbox"
                    checked={slot.isWorking}
                    onChange={(e) => {
                      const next = [...weeklySlots];
                      next[idx] = { ...slot, isWorking: e.target.checked };
                      setWeeklySlots(next);
                    }}
                  />
                  <span>{slot.dayName.slice(0, 3)}</span>
                </label>
                <input
                  type="time"
                  disabled={!slot.isWorking}
                  value={slot.startTime}
                  onChange={(e) => {
                    const next = [...weeklySlots];
                    next[idx] = { ...slot, startTime: e.target.value };
                    setWeeklySlots(next);
                  }}
                  className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 disabled:opacity-40"
                />
                <input
                  type="time"
                  disabled={!slot.isWorking}
                  value={slot.endTime}
                  onChange={(e) => {
                    const next = [...weeklySlots];
                    next[idx] = { ...slot, endTime: e.target.value };
                    setWeeklySlots(next);
                  }}
                  className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 disabled:opacity-40"
                />
                <select
                  disabled={!slot.isWorking}
                  value={slot.slotDurationMinutes}
                  onChange={(e) => {
                    const next = [...weeklySlots];
                    next[idx] = { ...slot, slotDurationMinutes: Number(e.target.value) };
                    setWeeklySlots(next);
                  }}
                  className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 disabled:opacity-40"
                >
                  <option value={15}>15 min</option>
                  <option value={20}>20 min</option>
                  <option value={30}>30 min</option>
                  <option value={45}>45 min</option>
                  <option value={60}>60 min</option>
                </select>
                <input
                  type="time"
                  disabled={!slot.isWorking}
                  value={slot.breakStart || ''}
                  onChange={(e) => {
                    const next = [...weeklySlots];
                    next[idx] = { ...slot, breakStart: e.target.value };
                    setWeeklySlots(next);
                  }}
                  title="Break start"
                  className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 disabled:opacity-40"
                />
                <input
                  type="time"
                  disabled={!slot.isWorking}
                  value={slot.breakEnd || ''}
                  onChange={(e) => {
                    const next = [...weeklySlots];
                    next[idx] = { ...slot, breakEnd: e.target.value };
                    setWeeklySlots(next);
                  }}
                  title="Break end"
                  className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 disabled:opacity-40"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setScheduleDoctor(null)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium">
              Save Weekly Roster
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
