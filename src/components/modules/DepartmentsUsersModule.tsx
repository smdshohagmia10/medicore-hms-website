import React, { useEffect, useState } from 'react';
import { Building2, Plus, Trash2, Users } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';
import { apiRequest } from '../../lib/api.ts';
import type { DepartmentDTO, ReceptionistDTO, UserDTO } from '../../types/hms.ts';
import { Avatar, Modal, StatusIndicator, TableSkeleton } from '../ui/Primitives.tsx';

export function DepartmentsUsersModule({
  onToast,
}: {
  onToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const { user } = useAuth();
  const [tab, setTab] = useState<'departments' | 'receptionists' | 'users'>('departments');
  const [departments, setDepartments] = useState<DepartmentDTO[]>([]);
  const [receptionists, setReceptionists] = useState<ReceptionistDTO[]>([]);
  const [users, setUsers] = useState<UserDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [deptOpen, setDeptOpen] = useState(false);
  const [deptForm, setDeptForm] = useState({
    name: '',
    code: '',
    description: '',
    headDoctorName: '',
    floorLocation: '',
    phoneExtension: '',
    isActive: true,
  });

  const [recOpen, setRecOpen] = useState(false);
  const [recForm, setRecForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    shift: 'Morning' as ReceptionistDTO['shift'],
    deskLocation: 'Main Atrium Desk B',
    status: 'ACTIVE' as ReceptionistDTO['status'],
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const depts = await apiRequest<DepartmentDTO[]>('/api/departments');
      setDepartments(depts);
      if (user?.role === 'ADMIN') {
        const [recs, usrs] = await Promise.all([
          apiRequest<ReceptionistDTO[]>('/api/receptionists'),
          apiRequest<UserDTO[]>('/api/users'),
        ]);
        setReceptionists(recs);
        setUsers(usrs);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load department directory.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user?.role]);

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/departments', { method: 'POST', body: deptForm });
      setDeptOpen(false);
      onToast('Clinical department created.', 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to add department.', 'error');
    }
  };

  const handleDeleteDept = async (id: string) => {
    try {
      await apiRequest(`/api/departments/${id}`, { method: 'DELETE' });
      onToast('Department removed.', 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Cannot remove department.', 'error');
    }
  };

  const handleCreateRec = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/receptionists', {
        method: 'POST',
        body: { ...recForm, password: recForm.password || undefined },
      });
      setRecOpen(false);
      onToast('Receptionist onboarded.', 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add receptionist.', 'error');
    }
  };

  const handleToggleUserStatus = async (u: UserDTO) => {
    const next = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await apiRequest(`/api/users/${u.id}/status`, { method: 'PATCH', body: { status: next } });
      onToast(`${u.fullName} set to ${next.toLowerCase()}.`, 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update status.', 'error');
    }
  };

  if (loading) return <TableSkeleton rows={5} cols={4} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Clinical Departments & Staff Access
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Hospital wings, medical specialties, front-desk receptionists, and account governance.
          </p>
        </div>

        {user?.role === 'ADMIN' && (
          <div className="flex items-center gap-2">
            {tab === 'departments' && (
              <button
                type="button"
                onClick={() => setDeptOpen(true)}
                className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Department</span>
              </button>
            )}
            {tab === 'receptionists' && (
              <button
                type="button"
                onClick={() => setRecOpen(true)}
                className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Receptionist</span>
              </button>
            )}
          </div>
        )}
      </div>

      {user?.role === 'ADMIN' && (
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setTab('departments')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md ${
              tab === 'departments'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Departments ({departments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('receptionists')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md ${
              tab === 'receptionists'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Receptionists ({receptionists.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md ${
              tab === 'users'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            System Users ({users.length})
          </button>
        </div>
      )}

      {tab === 'departments' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {departments.map((d) => (
            <div
              key={d.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-teal-400">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{d.name}</h3>
                      <p className="text-xs font-mono text-slate-500">{d.code} · Ext. {d.phoneExtension}</p>
                    </div>
                  </div>
                  <StatusIndicator status={d.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </div>
                <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{d.description}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>{d.floorLocation} · {d.doctorCount || 0} specialists</span>
                {user?.role === 'ADMIN' && (
                  <button
                    type="button"
                    onClick={() => handleDeleteDept(d.id)}
                    className="text-rose-600 hover:text-rose-800"
                    aria-label={`Delete ${d.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'receptionists' && user?.role === 'ADMIN' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 bg-slate-50/70 dark:bg-slate-950/50">
                <th className="py-3 px-4 font-medium">Employee ID</th>
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Desk & Shift</th>
                <th className="py-3 px-4 font-medium">Contact</th>
                <th className="py-3 px-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {receptionists.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4 font-mono text-slate-500">{r.employeeCode}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={r.avatarUrl} name={r.fullName} size="sm" />
                      <span className="font-medium text-slate-900 dark:text-slate-100">{r.fullName}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                    {r.deskLocation} · {r.shift} Shift
                  </td>
                  <td className="py-3 px-4 text-slate-500">{r.email} · {r.phone}</td>
                  <td className="py-3 px-4"><StatusIndicator status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && user?.role === 'ADMIN' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 bg-slate-50/70 dark:bg-slate-950/50">
                <th className="py-3 px-4 font-medium">User</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Access Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={u.avatarUrl} name={u.fullName} size="sm" />
                      <span className="font-medium text-slate-900 dark:text-slate-100">{u.fullName}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{u.email}</td>
                  <td className="py-3 px-4 font-mono text-slate-500">{u.role}</td>
                  <td className="py-3 px-4"><StatusIndicator status={u.status} /></td>
                  <td className="py-3 px-4 text-right">
                    {u.id !== user.id && (
                      <button
                        type="button"
                        onClick={() => handleToggleUserStatus(u)}
                        className="font-medium text-teal-700 dark:text-teal-400 hover:underline"
                      >
                        {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Department Modal */}
      <Modal open={deptOpen} onClose={() => setDeptOpen(false)} title="Create Clinical Department">
        <form onSubmit={handleCreateDept} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Department Name</label>
              <input
                required
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Code</label>
              <input
                required
                value={deptForm.code}
                onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value.toUpperCase() })}
                placeholder="DERM"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Floor / Wing</label>
              <input
                required
                value={deptForm.floorLocation}
                onChange={(e) => setDeptForm({ ...deptForm, floorLocation: e.target.value })}
                placeholder="West Wing · Floor 3"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Extension</label>
              <input
                required
                value={deptForm.phoneExtension}
                onChange={(e) => setDeptForm({ ...deptForm, phoneExtension: e.target.value })}
                placeholder="3400"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Description</label>
            <textarea
              required
              rows={2}
              value={deptForm.description}
              onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDeptOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium">
              Create Department
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Receptionist Modal */}
      <Modal open={recOpen} onClose={() => setRecOpen(false)} title="Onboard Receptionist Coordinator">
        <form onSubmit={handleCreateRec} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">Full Name</label>
            <input
              required
              value={recForm.fullName}
              onChange={(e) => setRecForm({ ...recForm, fullName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Email</label>
              <input
                type="email"
                required
                value={recForm.email}
                onChange={(e) => setRecForm({ ...recForm, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Phone</label>
              <input
                required
                value={recForm.phone}
                onChange={(e) => setRecForm({ ...recForm, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Shift</label>
              <select
                value={recForm.shift}
                onChange={(e) => setRecForm({ ...recForm, shift: e.target.value as ReceptionistDTO['shift'] })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              >
                <option value="Morning">Morning</option>
                <option value="Evening">Evening</option>
                <option value="Night">Night</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Desk Location</label>
              <input
                required
                value={recForm.deskLocation}
                onChange={(e) => setRecForm({ ...recForm, deskLocation: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRecOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>Create Account</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
