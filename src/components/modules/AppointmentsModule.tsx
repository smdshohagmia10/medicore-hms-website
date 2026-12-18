import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, Filter, Plus, RefreshCw, Search } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';
import { apiRequest } from '../../lib/api.ts';
import type { AppointmentDTO, DepartmentDTO, DoctorDTO, PatientDTO } from '../../types/hms.ts';
import { EmptyState, Modal, StatusIndicator, TableSkeleton } from '../ui/Primitives.tsx';

const PAGE_SIZE = 8;

export function AppointmentsModule({
  onToast,
}: {
  onToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const { user, patientProfile } = useAuth();
  const [appointments, setAppointments] = useState<AppointmentDTO[]>([]);
  const [departments, setDepartments] = useState<DepartmentDTO[]>([]);
  const [doctors, setDoctors] = useState<DoctorDTO[]>([]);
  const [patients, setPatients] = useState<PatientDTO[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  // Booking Modal
  const [bookOpen, setBookOpen] = useState(false);
  const [booking, setBooking] = useState({
    patientId: '',
    departmentId: '',
    doctorId: '',
    appointmentDate: new Date().toISOString().slice(0, 10),
    timeSlot: '',
    visitType: 'Consultation' as AppointmentDTO['visitType'],
    reason: '',
  });
  const [availableSlots, setAvailableSlots] = useState<Array<{ time: string; available: boolean }>>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Reschedule Modal
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentDTO | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    appointmentDate: '',
    timeSlot: '',
    reason: '',
  });
  const [rescheduleSlots, setRescheduleSlots] = useState<Array<{ time: string; available: boolean }>>([]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [appts, depts, docs, pats] = await Promise.all([
        apiRequest<AppointmentDTO[]>('/api/appointments'),
        apiRequest<DepartmentDTO[]>('/api/departments'),
        apiRequest<DoctorDTO[]>('/api/doctors'),
        user?.role === 'PATIENT' ? Promise.resolve([]) : apiRequest<PatientDTO[]>('/api/patients'),
      ]);
      setAppointments(appts);
      setDepartments(depts);
      setDoctors(docs);
      setPatients(pats);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load appointments.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user?.id]);

  // Fetch live slots when booking doctor/date changes
  useEffect(() => {
    if (!bookOpen || !booking.doctorId || !booking.appointmentDate) {
      setAvailableSlots([]);
      return;
    }
    let cancelled = false;
    setSlotsLoading(true);
    apiRequest<{ slots: Array<{ time: string; available: boolean }> }>(
      `/api/doctors/${booking.doctorId}/slots?date=${encodeURIComponent(booking.appointmentDate)}`
    )
      .then((res) => {
        if (!cancelled) setAvailableSlots(res.slots);
      })
      .catch(() => {
        if (!cancelled) setAvailableSlots([]);
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bookOpen, booking.doctorId, booking.appointmentDate]);

  // Fetch live slots for reschedule modal
  useEffect(() => {
    if (!rescheduleTarget || !rescheduleForm.appointmentDate) return;
    let cancelled = false;
    apiRequest<{ slots: Array<{ time: string; available: boolean }> }>(
      `/api/doctors/${rescheduleTarget.doctorId}/slots?date=${encodeURIComponent(rescheduleForm.appointmentDate)}`
    )
      .then((res) => {
        if (!cancelled) setRescheduleSlots(res.slots);
      })
      .catch(() => {
        if (!cancelled) setRescheduleSlots([]);
      });
    return () => {
      cancelled = true;
    };
  }, [rescheduleTarget, rescheduleForm.appointmentDate]);

  const filteredDoctorsForBooking = useMemo(() => {
    return doctors.filter(
      (d) => d.isAvailable && d.status === 'ACTIVE' && (!booking.departmentId || d.departmentId === booking.departmentId)
    );
  }, [doctors, booking.departmentId]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (deptFilter && a.departmentId !== deptFilter) return false;
      if (dateFrom && a.appointmentDate < dateFrom) return false;
      if (dateTo && a.appointmentDate > dateTo) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const match =
          a.appointmentCode.toLowerCase().includes(q) ||
          a.patientName.toLowerCase().includes(q) ||
          a.doctorName.toLowerCase().includes(q) ||
          a.departmentName.toLowerCase().includes(q) ||
          a.reason.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [appointments, statusFilter, deptFilter, dateFrom, dateTo, search]);

  const totalPages = Math.max(1, Math.ceil(filteredAppointments.length / PAGE_SIZE));
  const paginated = filteredAppointments.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openBookModal = () => {
    const firstDept = departments[0]?.id || '';
    const firstDoc = doctors.find((d) => d.isAvailable && (!firstDept || d.departmentId === firstDept)) || doctors[0];
    setBooking({
      patientId: user?.role === 'PATIENT' ? patientProfile?.id || '' : patients[0]?.id || '',
      departmentId: firstDoc?.departmentId || firstDept,
      doctorId: firstDoc?.id || '',
      appointmentDate: new Date().toISOString().slice(0, 10),
      timeSlot: '',
      visitType: 'Consultation',
      reason: '',
    });
    setBookOpen(true);
  };

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking.timeSlot) {
      onToast('Please select an available time slot.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/appointments', {
        method: 'POST',
        body: booking,
      });
      setBookOpen(false);
      onToast('Appointment scheduled successfully.', 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to book appointment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, status: AppointmentDTO['status']) => {
    try {
      await apiRequest(`/api/appointments/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      onToast(`Appointment status updated to ${status.replace('_', ' ').toLowerCase()}.`, 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleForm.timeSlot) return;
    setSubmitting(true);
    try {
      await apiRequest(`/api/appointments/${rescheduleTarget.id}/reschedule`, {
        method: 'PATCH',
        body: rescheduleForm,
      });
      setRescheduleTarget(null);
      onToast('Appointment rescheduled successfully.', 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to reschedule.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <TableSkeleton rows={6} cols={6} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Appointment Scheduling & Queue
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Conflict-protected clinical slot reservations, queue check-ins, and rescheduling.
          </p>
        </div>
        {user?.role !== 'DOCTOR' && (
          <button
            type="button"
            onClick={openBookModal}
            className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium hover:bg-[#14325B] dark:hover:bg-teal-500 inline-flex items-center gap-2 shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Book Appointment</span>
          </button>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search code, patient, doctor, reason..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="From date"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="To date"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
            {['ALL', 'PENDING', 'APPROVED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {st === 'ALL' ? 'All' : st.replace('_', ' ')}
              </button>
            ))}
          </div>
          {(search || deptFilter || dateFrom || dateTo || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setDeptFilter('');
                setDateFrom('');
                setDateTo('');
                setStatusFilter('ALL');
                setPage(1);
              }}
              className="text-xs text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
            >
              <Filter className="w-3 h-3" />
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Appointments Table */}
      {filteredAppointments.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No matching appointments"
          description="Adjust your filters or schedule a new patient consultation."
          actionLabel={user?.role !== 'DOCTOR' ? 'Book Appointment' : undefined}
          onAction={user?.role !== 'DOCTOR' ? openBookModal : undefined}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                  <th className="py-3 px-4 font-medium">Code</th>
                  <th className="py-3 px-4 font-medium">Patient</th>
                  <th className="py-3 px-4 font-medium">Doctor & Dept</th>
                  <th className="py-3 px-4 font-medium">Date & Slot</th>
                  <th className="py-3 px-4 font-medium">Type & Fee</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {paginated.map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {apt.appointmentCode}
                      {apt.queueNumber ? <span className="ml-1.5 text-teal-700 dark:text-teal-400">#{apt.queueNumber}</span> : null}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{apt.patientName}</p>
                      <p className="text-slate-500 font-mono">{apt.patientCode}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{apt.doctorName}</p>
                      <p className="text-slate-500">{apt.departmentName}</p>
                    </td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <p className="text-slate-900 dark:text-slate-100">{apt.appointmentDate}</p>
                      <p className="text-slate-500">{apt.timeSlot}</p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="text-slate-700 dark:text-slate-300">{apt.visitType}</p>
                      <p className="font-mono text-slate-500">${apt.consultationFee}</p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={apt.status} />
                    </td>
                    <td className="py-3 px-4 text-right space-x-2.5 whitespace-nowrap">
                      {user?.role !== 'PATIENT' && apt.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(apt.id, 'APPROVED')}
                            className="font-medium text-teal-700 dark:text-teal-400 hover:underline"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(apt.id, 'REJECTED')}
                            className="font-medium text-rose-600 dark:text-rose-400 hover:underline"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {['ADMIN', 'RECEPTIONIST'].includes(user?.role || '') &&
                        ['PENDING', 'APPROVED'].includes(apt.status) && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(apt.id, 'CHECKED_IN')}
                            className="font-medium text-[#0B1F3A] dark:text-cyan-400 hover:underline"
                          >
                            Check In
                          </button>
                        )}
                      {['ADMIN', 'DOCTOR', 'RECEPTIONIST'].includes(user?.role || '') &&
                        ['APPROVED', 'CHECKED_IN'].includes(apt.status) && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(apt.id, 'COMPLETED')}
                            className="font-medium text-teal-700 dark:text-teal-400 hover:underline"
                          >
                            Complete
                          </button>
                        )}
                      {['PENDING', 'APPROVED'].includes(apt.status) && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleTarget(apt);
                              setRescheduleForm({
                                appointmentDate: apt.appointmentDate,
                                timeSlot: '',
                                reason: '',
                              });
                            }}
                            className="text-slate-600 dark:text-slate-300 hover:underline"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(apt.id, 'CANCELLED')}
                            className="text-rose-600 dark:text-rose-400 hover:underline"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredAppointments.length)} of{' '}
                {filteredAppointments.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="font-mono">{page} / {totalPages}</span>
                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Book Appointment Modal */}
      <Modal
        open={bookOpen}
        onClose={() => setBookOpen(false)}
        title="Book Clinical Appointment"
        subtitle="Select department, specialist, date, and an open time slot"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleBookSubmit} className="space-y-4 text-xs">
          {user?.role !== 'PATIENT' && (
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Patient</label>
              <select
                required
                value={booking.patientId}
                onChange={(e) => setBooking({ ...booking, patientId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              >
                <option value="">Select patient...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({p.patientCode})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Department</label>
              <select
                required
                value={booking.departmentId}
                onChange={(e) => {
                  const deptId = e.target.value;
                  const firstDoc = doctors.find((d) => d.isAvailable && (!deptId || d.departmentId === deptId));
                  setBooking({
                    ...booking,
                    departmentId: deptId,
                    doctorId: firstDoc?.id || '',
                    timeSlot: '',
                  });
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Specialist Doctor</label>
              <select
                required
                value={booking.doctorId}
                onChange={(e) => {
                  const doc = doctors.find((d) => d.id === e.target.value);
                  setBooking({
                    ...booking,
                    doctorId: e.target.value,
                    departmentId: doc?.departmentId || booking.departmentId,
                    timeSlot: '',
                  });
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              >
                <option value="">Select doctor...</option>
                {filteredDoctorsForBooking.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName} · ${d.consultationFee}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Appointment Date</label>
              <input
                type="date"
                required
                min={new Date().toISOString().slice(0, 10)}
                value={booking.appointmentDate}
                onChange={(e) => setBooking({ ...booking, appointmentDate: e.target.value, timeSlot: '' })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Visit Type</label>
              <select
                value={booking.visitType}
                onChange={(e) => setBooking({ ...booking, visitType: e.target.value as AppointmentDTO['visitType'] })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              >
                <option value="Consultation">Consultation</option>
                <option value="Follow-Up">Follow-Up</option>
                <option value="Procedure">Procedure</option>
                <option value="Emergency">Emergency</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-teal-600" />
                <span>Available Time Slots</span>
              </label>
              <span className="text-slate-500">Reserved slots are locked automatically</span>
            </div>

            {slotsLoading ? (
              <div className="p-4 text-center text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                Loading doctor schedule...
              </div>
            ) : availableSlots.length === 0 ? (
              <div className="p-4 text-center text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                Doctor does not hold clinic hours on this date. Please select another day.
              </div>
            ) : (
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {availableSlots.map((slot) => (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => setBooking({ ...booking, timeSlot: slot.time })}
                    className={`py-2 px-2 rounded-lg border font-mono text-xs transition-colors ${
                      !slot.available
                        ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 line-through cursor-not-allowed'
                        : booking.timeSlot === slot.time
                          ? 'border-[#0B1F3A] dark:border-teal-500 bg-[#0B1F3A] dark:bg-teal-600 text-white font-semibold'
                          : 'border-slate-200 dark:border-slate-800 hover:border-teal-600 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {slot.time}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Chief Reason for Visit</label>
            <textarea
              required
              rows={2}
              value={booking.reason}
              onChange={(e) => setBooking({ ...booking, reason: e.target.value })}
              placeholder="Describe symptoms or purpose of consultation..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBookOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !booking.timeSlot}
              className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium disabled:opacity-50"
            >
              {submitting ? 'Confirming...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={`Reschedule ${rescheduleTarget?.appointmentCode || ''}`}
        subtitle={`${rescheduleTarget?.patientName} with ${rescheduleTarget?.doctorName}`}
      >
        <form onSubmit={handleRescheduleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">New Date</label>
            <input
              type="date"
              required
              min={new Date().toISOString().slice(0, 10)}
              value={rescheduleForm.appointmentDate}
              onChange={(e) => setRescheduleForm({ ...rescheduleForm, appointmentDate: e.target.value, timeSlot: '' })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">Available Time Slots</label>
            <div className="grid grid-cols-4 gap-2">
              {rescheduleSlots.map((slot) => (
                <button
                  key={slot.time}
                  type="button"
                  disabled={!slot.available}
                  onClick={() => setRescheduleForm({ ...rescheduleForm, timeSlot: slot.time })}
                  className={`py-2 rounded-lg border font-mono text-xs ${
                    !slot.available
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 line-through'
                      : rescheduleForm.timeSlot === slot.time
                        ? 'bg-[#0B1F3A] dark:bg-teal-600 text-white border-transparent'
                        : 'border-slate-200 dark:border-slate-800 hover:border-teal-600'
                  }`}
                >
                  {slot.time}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Reschedule Note</label>
            <input
              value={rescheduleForm.reason}
              onChange={(e) => setRescheduleForm({ ...rescheduleForm, reason: e.target.value })}
              placeholder="Optional reason for time change"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRescheduleTarget(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !rescheduleForm.timeSlot}
              className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Save New Slot</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
