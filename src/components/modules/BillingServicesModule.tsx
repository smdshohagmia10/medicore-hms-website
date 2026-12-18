import React, { useEffect, useState } from 'react';
import { CreditCard, Plus, Printer, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';
import { apiRequest } from '../../lib/api.ts';
import type { DepartmentDTO, HospitalServiceDTO, PatientDTO, PaymentDTO } from '../../types/hms.ts';
import { EmptyState, Modal, StatusIndicator, TableSkeleton } from '../ui/Primitives.tsx';

export function BillingServicesModule({
  onToast,
}: {
  onToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const { user } = useAuth();
  const [tab, setTab] = useState<'payments' | 'services'>('payments');
  const [payments, setPayments] = useState<PaymentDTO[]>([]);
  const [services, setServices] = useState<HospitalServiceDTO[]>([]);
  const [patients, setPatients] = useState<PatientDTO[]>([]);
  const [departments, setDepartments] = useState<DepartmentDTO[]>([]);
  const [loading, setLoading] = useState(true);

  // Payment Modal
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    patientId: '',
    serviceDescription: '',
    amount: 180,
    method: 'CARD' as PaymentDTO['method'],
    status: 'PAID' as PaymentDTO['status'],
  });

  // Service Modal
  const [srvOpen, setSrvOpen] = useState(false);
  const [srvForm, setSrvForm] = useState({
    code: '',
    name: '',
    category: 'Consultation' as HospitalServiceDTO['category'],
    departmentId: '',
    basePrice: 120,
    durationMinutes: 30,
    isActive: true,
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pays, srvs, depts, pats] = await Promise.all([
        apiRequest<PaymentDTO[]>('/api/payments'),
        apiRequest<HospitalServiceDTO[]>('/api/services'),
        apiRequest<DepartmentDTO[]>('/api/departments'),
        user?.role === 'PATIENT' ? Promise.resolve([]) : apiRequest<PatientDTO[]>('/api/patients'),
      ]);
      setPayments(pays);
      setServices(srvs);
      setDepartments(depts);
      setPatients(pats);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load billing records.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user?.id]);

  const canManageBilling = user?.role === 'ADMIN' || user?.role === 'RECEPTIONIST';

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/payments', { method: 'POST', body: payForm });
      setPayOpen(false);
      onToast('Invoice created and recorded.', 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not record payment.', 'error');
    }
  };

  const handleMarkPaid = async (id: string) => {
    try {
      await apiRequest(`/api/payments/${id}/status`, { method: 'PATCH', body: { status: 'PAID' } });
      onToast('Invoice marked as Paid.', 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update invoice.', 'error');
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/services', { method: 'POST', body: srvForm });
      setSrvOpen(false);
      onToast('Hospital service added to catalog.', 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to create service.', 'error');
    }
  };

  const handleDeleteService = async (id: string) => {
    try {
      await apiRequest(`/api/services/${id}`, { method: 'DELETE' });
      onToast('Service removed.', 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to remove service.', 'error');
    }
  };

  if (loading) return <TableSkeleton rows={5} cols={6} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Billing, Invoices & Hospital Services
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Transparent patient ledger, payment processing, and clinical service fee schedules.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {canManageBilling && tab === 'payments' && (
            <button
              type="button"
              onClick={() => {
                setPayForm({
                  patientId: patients[0]?.id || '',
                  serviceDescription: services[0]?.name || 'Specialist Consultation',
                  amount: services[0]?.basePrice || 180,
                  method: 'CARD',
                  status: 'PAID',
                });
                setPayOpen(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Invoice</span>
            </button>
          )}
          {user?.role === 'ADMIN' && tab === 'services' && (
            <button
              type="button"
              onClick={() => {
                setSrvForm({
                  code: '',
                  name: '',
                  category: 'Consultation',
                  departmentId: departments[0]?.id || '',
                  basePrice: 120,
                  durationMinutes: 30,
                  isActive: true,
                });
                setSrvOpen(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Service</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setTab('payments')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${
              tab === 'payments'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Invoices & Payments ({payments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('services')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${
              tab === 'services'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Clinical Services Catalog ({services.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium inline-flex items-center gap-1.5 no-print"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print Ledger</span>
        </button>
      </div>

      {tab === 'payments' ? (
        payments.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No billing records"
            description="Consultation invoices and receipts will appear here."
          />
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                    <th className="py-3 px-4 font-medium">Invoice #</th>
                    <th className="py-3 px-4 font-medium">Patient</th>
                    <th className="py-3 px-4 font-medium">Service Description</th>
                    <th className="py-3 px-4 font-medium">Method</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    {canManageBilling && <th className="py-3 px-4 font-medium text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {payments.map((pay) => (
                    <tr key={pay.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">{pay.invoiceNumber}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                        {pay.patientName} <span className="font-mono text-slate-400">({pay.patientCode})</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{pay.serviceDescription}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">{pay.method}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-right text-slate-900 dark:text-slate-100">
                        ${pay.totalAmount.toFixed(2)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusIndicator status={pay.status} />
                      </td>
                      {canManageBilling && (
                        <td className="py-3 px-4 text-right">
                          {pay.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => handleMarkPaid(pay.id)}
                              className="font-medium text-teal-700 dark:text-teal-400 hover:underline"
                            >
                              Mark Paid
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                  <th className="py-3 px-4 font-medium">Code</th>
                  <th className="py-3 px-4 font-medium">Service Name</th>
                  <th className="py-3 px-4 font-medium">Department</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium text-right">Duration</th>
                  <th className="py-3 px-4 font-medium text-right">Base Price</th>
                  {user?.role === 'ADMIN' && <th className="py-3 px-4 font-medium text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {services.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-slate-500">{s.code}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{s.name}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{s.departmentName}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{s.category}</td>
                    <td className="py-3 px-4 font-mono text-right">{s.durationMinutes} min</td>
                    <td className="py-3 px-4 font-mono font-semibold text-right">${s.basePrice.toFixed(2)}</td>
                    {user?.role === 'ADMIN' && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteService(s.id)}
                          className="text-rose-600 hover:text-rose-800"
                          aria-label={`Remove ${s.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Invoice Modal */}
      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Create Patient Invoice">
        <form onSubmit={handleRecordPayment} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-medium mb-1">Patient</label>
            <select
              required
              value={payForm.patientId}
              onChange={(e) => setPayForm({ ...payForm, patientId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.patientCode})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Service Description</label>
            <input
              required
              value={payForm.serviceDescription}
              onChange={(e) => setPayForm({ ...payForm, serviceDescription: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Amount ($)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Method</label>
              <select
                value={payForm.method}
                onChange={(e) => setPayForm({ ...payForm, method: e.target.value as PaymentDTO['method'] })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              >
                <option value="CARD">Card</option>
                <option value="CASH">Cash</option>
                <option value="INSURANCE">Insurance</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Status</label>
              <select
                value={payForm.status}
                onChange={(e) => setPayForm({ ...payForm, status: e.target.value as PaymentDTO['status'] })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              >
                <option value="PAID">Paid</option>
                <option value="PENDING">Pending</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium">
              Save Invoice
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Service Modal */}
      <Modal open={srvOpen} onClose={() => setSrvOpen(false)} title="Add Clinical Service">
        <form onSubmit={handleCreateService} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Service Code</label>
              <input
                required
                value={srvForm.code}
                onChange={(e) => setSrvForm({ ...srvForm, code: e.target.value.toUpperCase() })}
                placeholder="RAD-MRI"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Department</label>
              <select
                required
                value={srvForm.departmentId}
                onChange={(e) => setSrvForm({ ...srvForm, departmentId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Service Name</label>
            <input
              required
              value={srvForm.name}
              onChange={(e) => setSrvForm({ ...srvForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Category</label>
              <select
                value={srvForm.category}
                onChange={(e) => setSrvForm({ ...srvForm, category: e.target.value as HospitalServiceDTO['category'] })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              >
                <option value="Consultation">Consultation</option>
                <option value="Diagnostic">Diagnostic</option>
                <option value="Laboratory">Laboratory</option>
                <option value="Procedure">Procedure</option>
                <option value="Emergency">Emergency</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Price ($)</label>
              <input
                type="number"
                required
                min={0}
                value={srvForm.basePrice}
                onChange={(e) => setSrvForm({ ...srvForm, basePrice: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Duration (min)</label>
              <input
                type="number"
                required
                min={5}
                value={srvForm.durationMinutes}
                onChange={(e) => setSrvForm({ ...srvForm, durationMinutes: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSrvOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium">
              Add Service
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
