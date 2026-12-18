import React, { useEffect, useState } from 'react';
import { FileText, Pill, Plus, Printer, Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';
import { apiRequest } from '../../lib/api.ts';
import type { MedicalRecordDTO, MedicationItem, PatientDTO, PrescriptionDTO } from '../../types/hms.ts';
import { EmptyState, Modal, TableSkeleton } from '../ui/Primitives.tsx';

export function ClinicalRecordsModule({
  onToast,
}: {
  onToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const { user } = useAuth();
  const [tab, setTab] = useState<'records' | 'prescriptions'>('records');
  const [records, setRecords] = useState<MedicalRecordDTO[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionDTO[]>([]);
  const [patients, setPatients] = useState<PatientDTO[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Medical Record Modal + AI Summarizer
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteForm, setNoteForm] = useState({
    patientId: '',
    chiefComplaint: '',
    clinicalNotes: '',
    assessment: '',
    treatmentPlan: '',
    bloodPressure: '120/80',
    heartRateBpm: 72,
    temperatureC: 36.8,
    spo2Percent: 98,
    weightKg: 70,
  });

  // AI Note Summary Panel (Doctor / Admin)
  const [aiResult, setAiResult] = useState<{
    summary: string;
    keyPoints: string[];
    followUpItems: string[];
    disclaimer: string;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecordDTO | null>(null);

  // Add Prescription Modal & Print Rx Modal
  const [rxOpen, setRxOpen] = useState(false);
  const [rxForm, setRxForm] = useState({
    patientId: '',
    diagnosis: '',
    clinicalAdvice: '',
    followUpDate: '',
  });
  const [medications, setMedications] = useState<MedicationItem[]>([
    { name: '', dosage: '', frequency: '', duration: '', instructions: '' },
  ]);
  const [selectedRx, setSelectedRx] = useState<PrescriptionDTO | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [recs, rxs, pats] = await Promise.all([
        apiRequest<MedicalRecordDTO[]>('/api/medical-records'),
        apiRequest<PrescriptionDTO[]>('/api/prescriptions'),
        user?.role === 'PATIENT' ? Promise.resolve([]) : apiRequest<PatientDTO[]>('/api/patients'),
      ]);
      setRecords(recs);
      setPrescriptions(rxs);
      setPatients(pats);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load clinical records.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user?.id]);

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/medical-records', {
        method: 'POST',
        body: {
          patientId: noteForm.patientId,
          chiefComplaint: noteForm.chiefComplaint,
          clinicalNotes: noteForm.clinicalNotes,
          assessment: noteForm.assessment,
          treatmentPlan: noteForm.treatmentPlan,
          vitals: {
            bloodPressure: noteForm.bloodPressure,
            heartRateBpm: noteForm.heartRateBpm,
            temperatureC: noteForm.temperatureC,
            spo2Percent: noteForm.spo2Percent,
            weightKg: noteForm.weightKg,
          },
        },
      });
      setNoteOpen(false);
      onToast('Clinical encounter note saved to patient chart.', 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save clinical note.', 'error');
    }
  };

  const handleSummarizeNote = async (input: {
    chiefComplaint?: string;
    clinicalNotes: string;
    assessment?: string;
    treatmentPlan?: string;
  }) => {
    setAiLoading(true);
    setAiResult(null);
    try {
      const res = await apiRequest<{
        summary: string;
        keyPoints: string[];
        followUpItems: string[];
        disclaimer: string;
      }>('/api/ai/summarize-note', {
        method: 'POST',
        body: input,
      });
      setAiResult(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'AI note summary unavailable.', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreateRx = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/prescriptions', {
        method: 'POST',
        body: {
          patientId: rxForm.patientId,
          diagnosis: rxForm.diagnosis,
          clinicalAdvice: rxForm.clinicalAdvice,
          followUpDate: rxForm.followUpDate,
          medications: medications.filter((m) => m.name.trim()),
        },
      });
      setRxOpen(false);
      onToast('Prescription issued and shared with patient.', 'success');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to create prescription.', 'error');
    }
  };

  if (loading) return <TableSkeleton rows={5} cols={4} />;

  const isDoctor = user?.role === 'DOCTOR';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Medical Records & Prescriptions
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Encounter notes, vital signs, digital prescriptions, and optional clinician note summarization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isDoctor && (
            <>
              <button
                type="button"
                onClick={() => {
                  setAiResult(null);
                  setNoteForm({
                    patientId: patients[0]?.id || '',
                    chiefComplaint: '',
                    clinicalNotes: '',
                    assessment: '',
                    treatmentPlan: '',
                    bloodPressure: '120/80',
                    heartRateBpm: 72,
                    temperatureC: 36.8,
                    spo2Percent: 98,
                    weightKg: 70,
                  });
                  setNoteOpen(true);
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Clinical Note</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRxForm({
                    patientId: patients[0]?.id || '',
                    diagnosis: '',
                    clinicalAdvice: '',
                    followUpDate: '',
                  });
                  setMedications([{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
                  setRxOpen(true);
                }}
                className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Pill className="w-3.5 h-3.5" />
                <span>Issue Prescription</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('records')}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === 'records'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Clinical Encounter Notes ({records.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('prescriptions')}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === 'prescriptions'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Prescriptions ({prescriptions.length})
        </button>
      </div>

      {tab === 'records' ? (
        records.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No clinical records available"
            description="Encounter notes recorded by attending physicians will appear here."
          />
        ) : (
          <div className="space-y-4">
            {records.map((rec) => (
              <div
                key={rec.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                      <span>{rec.recordCode}</span>
                      <span>·</span>
                      <span>{new Date(rec.recordedAt).toLocaleDateString()}</span>
                      <span>·</span>
                      <span>{rec.departmentName}</span>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                      {rec.patientName} — {rec.chiefComplaint}
                    </h3>
                    <p className="text-xs text-slate-500">Attending: {rec.doctorName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {['DOCTOR', 'ADMIN'].includes(user?.role || '') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRecord(rec);
                          handleSummarizeNote({
                            chiefComplaint: rec.chiefComplaint,
                            clinicalNotes: rec.clinicalNotes,
                            assessment: rec.assessment,
                            treatmentPlan: rec.treatmentPlan,
                          });
                        }}
                        className="px-3 py-1.5 rounded-lg border border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-950/60"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Summarize Note (AI Assist)</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Vitals Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-500">BP</span>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {rec.vitals.bloodPressure || '—'} mmHg
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Heart Rate</span>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {rec.vitals.heartRateBpm || '—'} bpm
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Temp</span>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {rec.vitals.temperatureC || '—'} °C
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">SpO2</span>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {rec.vitals.spo2Percent || '—'} %
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Weight</span>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {rec.vitals.weightKg || '—'} kg
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-1">
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-slate-300">Clinical Notes</p>
                    <p className="mt-1 text-slate-600 dark:text-slate-400 leading-relaxed">{rec.clinicalNotes}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-slate-300">Clinician Assessment</p>
                    <p className="mt-1 text-slate-600 dark:text-slate-400 leading-relaxed">{rec.assessment}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-slate-300">Treatment Plan</p>
                    <p className="mt-1 text-slate-600 dark:text-slate-400 leading-relaxed">{rec.treatmentPlan}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : prescriptions.length === 0 ? (
        <EmptyState
          icon={Pill}
          title="No prescriptions issued"
          description="Digital prescriptions issued by physicians will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {prescriptions.map((rx) => (
            <div
              key={rx.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-mono text-slate-500">
                    {rx.prescriptionCode} · Issued {new Date(rx.issuedAt).toLocaleDateString()}
                  </p>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {rx.patientName} ({rx.patientCode})
                  </h3>
                  <p className="text-xs text-teal-700 dark:text-teal-400">
                    Diagnosis: {rx.diagnosis} · {rx.doctorName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRx(rx)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Rx</span>
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg text-xs">
                {rx.medications.map((m, idx) => (
                  <div key={idx} className="p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {m.name} ({m.dosage})
                      </p>
                      <p className="text-slate-500">{m.frequency} · {m.duration}</p>
                    </div>
                    {m.instructions && <span className="text-slate-400 text-right">{m.instructions}</span>}
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                <span className="font-medium text-slate-800 dark:text-slate-200">Advice:</span> {rx.clinicalAdvice}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* AI Note Summary Modal */}
      <Modal
        open={Boolean(selectedRecord)}
        onClose={() => {
          setSelectedRecord(null);
          setAiResult(null);
        }}
        title={`Documentation Summary · ${selectedRecord?.recordCode || ''}`}
        subtitle="AI-assisted condensation of clinician-entered medical notes"
      >
        {aiLoading ? (
          <div className="py-8 text-center text-xs text-slate-500">Generating structured clinical summary...</div>
        ) : aiResult ? (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-300 leading-relaxed">
              {aiResult.disclaimer}
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">Summary</p>
              <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">{aiResult.summary}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">Key Clinical Observations</p>
              <ul className="mt-1.5 list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-300">
                {aiResult.keyPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">Documented Follow-Up Items</p>
              <ul className="mt-1.5 list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-300">
                {aiResult.followUpItems.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 py-4">Unable to generate summary. Check API configuration.</p>
        )}
      </Modal>

      {/* Add Clinical Note Modal */}
      <Modal
        open={noteOpen}
        onClose={() => setNoteOpen(false)}
        title="Add Clinical Encounter Note"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreateRecord} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-medium mb-1">Patient</label>
            <select
              required
              value={noteForm.patientId}
              onChange={(e) => setNoteForm({ ...noteForm, patientId: e.target.value })}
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
            <label className="block font-medium mb-1">Chief Complaint</label>
            <input
              required
              value={noteForm.chiefComplaint}
              onChange={(e) => setNoteForm({ ...noteForm, chiefComplaint: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="grid grid-cols-5 gap-2">
            <div>
              <label className="block font-medium mb-1">BP</label>
              <input
                value={noteForm.bloodPressure}
                onChange={(e) => setNoteForm({ ...noteForm, bloodPressure: e.target.value })}
                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">HR (bpm)</label>
              <input
                type="number"
                value={noteForm.heartRateBpm}
                onChange={(e) => setNoteForm({ ...noteForm, heartRateBpm: Number(e.target.value) })}
                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Temp (°C)</label>
              <input
                type="number"
                step="0.1"
                value={noteForm.temperatureC}
                onChange={(e) => setNoteForm({ ...noteForm, temperatureC: Number(e.target.value) })}
                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">SpO2 (%)</label>
              <input
                type="number"
                value={noteForm.spo2Percent}
                onChange={(e) => setNoteForm({ ...noteForm, spo2Percent: Number(e.target.value) })}
                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Wt (kg)</label>
              <input
                type="number"
                step="0.1"
                value={noteForm.weightKg}
                onChange={(e) => setNoteForm({ ...noteForm, weightKg: Number(e.target.value) })}
                className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Clinical Examination Notes</label>
            <textarea
              required
              rows={3}
              value={noteForm.clinicalNotes}
              onChange={(e) => setNoteForm({ ...noteForm, clinicalNotes: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Assessment</label>
              <textarea
                required
                rows={2}
                value={noteForm.assessment}
                onChange={(e) => setNoteForm({ ...noteForm, assessment: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Treatment Plan</label>
              <textarea
                required
                rows={2}
                value={noteForm.treatmentPlan}
                onChange={(e) => setNoteForm({ ...noteForm, treatmentPlan: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNoteOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium">
              Save Clinical Note
            </button>
          </div>
        </form>
      </Modal>

      {/* Issue Prescription Modal */}
      <Modal
        open={rxOpen}
        onClose={() => setRxOpen(false)}
        title="Issue Digital Prescription"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreateRx} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Patient</label>
              <select
                required
                value={rxForm.patientId}
                onChange={(e) => setRxForm({ ...rxForm, patientId: e.target.value })}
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
              <label className="block font-medium mb-1">Primary Diagnosis</label>
              <input
                required
                value={rxForm.diagnosis}
                onChange={(e) => setRxForm({ ...rxForm, diagnosis: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-medium">Medications</label>
              <button
                type="button"
                onClick={() =>
                  setMedications([...medications, { name: '', dosage: '', frequency: '', duration: '', instructions: '' }])
                }
                className="text-teal-700 dark:text-teal-400 font-medium hover:underline"
              >
                + Add Medication
              </button>
            </div>
            {medications.map((med, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center">
                <input
                  required
                  placeholder="Medication"
                  value={med.name}
                  onChange={(e) => {
                    const next = [...medications];
                    next[idx] = { ...med, name: e.target.value };
                    setMedications(next);
                  }}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
                <input
                  required
                  placeholder="Dosage (e.g. 500mg)"
                  value={med.dosage}
                  onChange={(e) => {
                    const next = [...medications];
                    next[idx] = { ...med, dosage: e.target.value };
                    setMedications(next);
                  }}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
                <input
                  required
                  placeholder="Frequency"
                  value={med.frequency}
                  onChange={(e) => {
                    const next = [...medications];
                    next[idx] = { ...med, frequency: e.target.value };
                    setMedications(next);
                  }}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
                <input
                  required
                  placeholder="Duration"
                  value={med.duration}
                  onChange={(e) => {
                    const next = [...medications];
                    next[idx] = { ...med, duration: e.target.value };
                    setMedications(next);
                  }}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
                <div className="flex items-center gap-1">
                  <input
                    placeholder="Instructions"
                    value={med.instructions || ''}
                    onChange={(e) => {
                      const next = [...medications];
                      next[idx] = { ...med, instructions: e.target.value };
                      setMedications(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                  />
                  {medications.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setMedications(medications.filter((_, i) => i !== idx))}
                      className="text-rose-500 p-1"
                      aria-label="Remove row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Clinical Advice</label>
              <input
                required
                value={rxForm.clinicalAdvice}
                onChange={(e) => setRxForm({ ...rxForm, clinicalAdvice: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Follow-Up Date</label>
              <input
                type="date"
                value={rxForm.followUpDate}
                onChange={(e) => setRxForm({ ...rxForm, followUpDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRxOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium">
              Issue Prescription
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Prescription Preview Modal */}
      <Modal
        open={Boolean(selectedRx)}
        onClose={() => setSelectedRx(null)}
        title="Printable Prescription"
        maxWidth="max-w-xl"
      >
        {selectedRx && (
          <div className="space-y-4 text-xs">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-start justify-between">
              <div>
                <p className="text-base font-bold text-slate-900 dark:text-slate-100">MediCore Medical Center</p>
                <p className="text-slate-500">Prescribing Physician: {selectedRx.doctorName}</p>
              </div>
              <div className="text-right font-mono">
                <p className="font-semibold">{selectedRx.prescriptionCode}</p>
                <p className="text-slate-500">{new Date(selectedRx.issuedAt).toLocaleDateString()}</p>
              </div>
            </div>
            <div className="flex justify-between">
              <p>
                <span className="text-slate-500">Patient:</span>{' '}
                <span className="font-semibold">{selectedRx.patientName}</span> ({selectedRx.patientCode})
              </p>
              <p>
                <span className="text-slate-500">Diagnosis:</span>{' '}
                <span className="font-semibold">{selectedRx.diagnosis}</span>
              </p>
            </div>
            <table className="w-full border border-slate-200 dark:border-slate-800 text-left">
              <thead className="bg-slate-50 dark:bg-slate-950">
                <tr>
                  <th className="p-2">Medication</th>
                  <th className="p-2">Dosage</th>
                  <th className="p-2">Frequency</th>
                  <th className="p-2">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {selectedRx.medications.map((m, i) => (
                  <tr key={i}>
                    <td className="p-2 font-medium">{m.name}</td>
                    <td className="p-2">{m.dosage}</td>
                    <td className="p-2">{m.frequency}</td>
                    <td className="p-2">{m.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-slate-600 dark:text-slate-300">
              <span className="font-semibold">Clinical Advice:</span> {selectedRx.clinicalAdvice}
            </p>
            <div className="flex justify-end gap-2 pt-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white font-medium inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Prescription</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
