import React, { useState } from 'react';
import { Building2, Eye, EyeOff, Lock, Mail, Moon, ShieldCheck, Sun, UserPlus } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';
import { useTheme } from '../../hooks/useTheme.tsx';

const DEMO_ROLES = [
  {
    role: 'Admin',
    name: 'Elena Vance',
    email: 'admin@medicore.demo',
    subtitle: 'Operations, analytics & system governance',
  },
  {
    role: 'Doctor',
    name: 'Dr. Marcus Sterling',
    email: 'doctor@medicore.demo',
    subtitle: 'Consultations, EMR notes & prescriptions',
  },
  {
    role: 'Patient',
    name: 'Arthur Pendelton',
    email: 'patient@medicore.demo',
    subtitle: 'Doctor booking, Rx & health records',
  },
  {
    role: 'Receptionist',
    name: 'Sarah Jenkins',
    email: 'receptionist@medicore.demo',
    subtitle: 'Check-in queue, registration & billing',
  },
] as const;

export function AuthPortal() {
  const { login, registerPatient, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('admin@medicore.demo');
  const [password, setPassword] = useState('MediCore@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    dateOfBirth: '1990-01-15',
    gender: 'Female' as 'Male' | 'Female' | 'Other',
    bloodGroup: 'O+' as 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
  });

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const handleQuickDemo = async (demoEmail: string) => {
    setError(null);
    setEmail(demoEmail);
    setPassword('MediCore@2026');
    try {
      await login(demoEmail, 'MediCore@2026');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await registerPatient(regForm);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Architectural Clinical Showcase */}
      <div className="relative hidden lg:flex lg:col-span-6 flex-col justify-between bg-[#0B1F3A] text-white overflow-hidden">
        <img
          src="/src/assets/images/hospital_campus_hero_1797568609263.jpg"
          alt="MediCore Medical Center Atrium"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071426]/95 via-[#0B1F3A]/70 to-[#0B1F3A]/60" />

        <div className="relative z-10 p-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-500/20 border border-teal-400/40 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-teal-300" />
            </div>
            <span className="text-lg font-semibold tracking-tight font-display">MediCore HMS</span>
          </div>
          <span className="text-xs text-slate-300">Main Metropolitan Campus</span>
        </div>

        <div className="relative z-10 p-10 max-w-xl">
          <p className="text-xs font-medium text-teal-300 tracking-wide">Enterprise Clinical Operations</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight text-white [text-wrap:balance]">
            Coordinated hospital scheduling, clinical records, and outpatient care in one unified workspace.
          </h1>
          <p className="mt-4 text-sm text-slate-200/90 leading-relaxed">
            Built with strict role-based isolation for hospital administrators, attending physicians, front-desk coordinators, and patients.
          </p>

          <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-3 gap-6 text-xs">
            <div>
              <p className="font-mono text-lg font-semibold text-white tabular-nums">4 Roles</p>
              <p className="mt-1 text-slate-300">Scoped clinical access</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-white tabular-nums">Zero-Conflict</p>
              <p className="mt-1 text-slate-300">Atomic slot reservations</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-white tabular-nums">Audit Trail</p>
              <p className="mt-1 text-slate-300">Immutable activity log</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Workspace */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="w-8 h-8 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 flex items-center justify-center text-white">
              <Building2 className="w-4 h-4" />
            </div>
            <span className="font-display font-semibold text-slate-900 dark:text-slate-100">MediCore HMS</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle color theme"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Staff & Patient Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              New Patient Registration
            </button>
          </div>

          {error && (
            <div className="mt-5 p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <>
              <div className="mt-6">
                <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Sign in to workspace</h2>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                  Access your authorized clinical, operational, or patient portal.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                      placeholder="name@medicore.demo"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                      placeholder="Enter password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label="Toggle password visibility"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-sm font-medium hover:bg-[#14325B] dark:hover:bg-teal-500 disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
              </form>

              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Demo Role Workspaces
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    Pass: MediCore@2026
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {DEMO_ROLES.map((item) => (
                    <button
                      key={item.role}
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickDemo(item.email)}
                      className="text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-600 dark:hover:border-teal-500 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {item.role}
                        </span>
                        <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                          Enter →
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.name} · {item.subtitle}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="mt-6">
                <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Patient Registration</h2>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                  Create your MediCore patient profile to book consultations and review records.
                </p>
              </div>

              <form onSubmit={handleRegisterSubmit} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
                  <input
                    required
                    value={regForm.fullName}
                    onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    placeholder="Jordan Taylor"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    placeholder="jordan@example.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Phone</label>
                  <input
                    required
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    placeholder="+1 (555) 234-5678"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    required
                    value={regForm.dateOfBirth}
                    onChange={(e) => setRegForm({ ...regForm, dateOfBirth: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Gender</label>
                  <select
                    value={regForm.gender}
                    onChange={(e) => setRegForm({ ...regForm, gender: e.target.value as 'Male' | 'Female' | 'Other' })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Blood Group</label>
                  <select
                    value={regForm.bloodGroup}
                    onChange={(e) => setRegForm({ ...regForm, bloodGroup: e.target.value as typeof regForm.bloodGroup })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  >
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Unknown'].map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Password (min 8)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    placeholder="Create strong password"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Address</label>
                  <input
                    required
                    value={regForm.address}
                    onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    placeholder="Street, City, Postal Code"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Emergency Contact</label>
                  <input
                    required
                    value={regForm.emergencyContactName}
                    onChange={(e) => setRegForm({ ...regForm, emergencyContactName: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    placeholder="Contact name"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Emergency Phone</label>
                  <input
                    required
                    value={regForm.emergencyContactPhone}
                    onChange={(e) => setRegForm({ ...regForm, emergencyContactPhone: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    placeholder="+1 (555) 987-6543"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="sm:col-span-2 mt-2 py-2.5 px-4 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white text-sm font-medium hover:bg-[#14325B] dark:hover:bg-teal-500 flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{loading ? 'Creating account...' : 'Complete Patient Registration'}</span>
                </button>
              </form>
            </>
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>Role-scoped authentication & audit logging active</span>
          </span>
          <span>Synthetic demonstration data</span>
        </div>
      </div>
    </div>
  );
}
