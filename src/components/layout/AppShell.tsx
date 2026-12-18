import React, { useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  Calendar,
  CreditCard,
  FileText,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Shield,
  Stethoscope,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';
import { useLocale } from '../../hooks/useLocale.tsx';
import { useTheme } from '../../hooks/useTheme.tsx';
import { apiRequest } from '../../lib/api.ts';
import type { AppointmentDTO, DepartmentDTO, DoctorDTO, NotificationDTO, PatientDTO } from '../../types/hms.ts';
import { Avatar, Modal, StatusIndicator } from '../ui/Primitives.tsx';

export type NavSection =
  | 'overview'
  | 'appointments'
  | 'doctors'
  | 'patients'
  | 'clinical'
  | 'billing'
  | 'departments'
  | 'reports'
  | 'settings';

interface NavItem {
  id: NavSection;
  labelKey: Parameters<ReturnType<typeof useLocale>['tr']>[0];
  icon: React.ComponentType<{ className?: string }>;
  roles: Array<'ADMIN' | 'DOCTOR' | 'PATIENT' | 'RECEPTIONIST'>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', labelKey: 'overview', icon: LayoutDashboard, roles: ['ADMIN', 'DOCTOR', 'PATIENT', 'RECEPTIONIST'] },
  { id: 'appointments', labelKey: 'appointments', icon: Calendar, roles: ['ADMIN', 'DOCTOR', 'PATIENT', 'RECEPTIONIST'] },
  { id: 'doctors', labelKey: 'doctors', icon: Stethoscope, roles: ['ADMIN', 'DOCTOR', 'PATIENT', 'RECEPTIONIST'] },
  { id: 'patients', labelKey: 'patients', icon: Users, roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST'] },
  { id: 'clinical', labelKey: 'clinical', icon: FileText, roles: ['ADMIN', 'DOCTOR', 'PATIENT'] },
  { id: 'billing', labelKey: 'billing', icon: CreditCard, roles: ['ADMIN', 'PATIENT', 'RECEPTIONIST'] },
  { id: 'departments', labelKey: 'departments', icon: Building2, roles: ['ADMIN', 'PATIENT'] },
  { id: 'reports', labelKey: 'reports', icon: Shield, roles: ['ADMIN', 'RECEPTIONIST'] },
  { id: 'settings', labelKey: 'settings', icon: Settings, roles: ['ADMIN', 'DOCTOR', 'PATIENT', 'RECEPTIONIST'] },
];

export function AppShell({
  activeSection,
  onNavigate,
  children,
}: {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { locale, toggleLocale, tr } = useLocale();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Notifications state
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationDTO[]>([]);

  // Global search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{
    doctors: DoctorDTO[];
    patients: PatientDTO[];
    appointments: AppointmentDTO[];
    departments: DepartmentDTO[];
  } | null>(null);

  const loadNotifications = async () => {
    try {
      const list = await apiRequest<NotificationDTO[]>('/api/notifications');
      setNotifications(list);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [activeSection]);

  useEffect(() => {
    if (!searchOpen) return;
    const timer = setTimeout(async () => {
      if (!searchQuery.trim()) {
        setSearchResults(null);
        return;
      }
      try {
        const res = await apiRequest<{
          doctors: DoctorDTO[];
          patients: PatientDTO[];
          appointments: AppointmentDTO[];
          departments: DepartmentDTO[];
        }>(`/api/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(res);
      } catch {
        setSearchResults(null);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const visibleNav = NAV_ITEMS.filter((item) => user && item.roles.includes(user.role));
  const currentNav = visibleNav.find((n) => n.id === activeSection) || visibleNav[0];

  if (!user) return null;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="px-5 h-16 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0B1F3A] dark:bg-teal-600 text-white flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <span className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 truncate">
            MediCore HMS
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#0B1F3A] text-white dark:bg-teal-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{tr(item.labelKey)}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-3">
          <Avatar src={user.avatarUrl} name={user.fullName} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {user.fullName}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user.role.charAt(0) + user.role.slice(1).toLowerCase()} · {user.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{tr('signOut')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div className="flex-1 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                MediCore HMS
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentNav ? tr(currentNav.labelKey) : 'Dashboard'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline max-w-[180px] truncate">{tr('searchPlaceholder')}</span>
            </button>

            <button
              type="button"
              onClick={toggleLocale}
              title="Switch language (English / বাংলা)"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{locale === 'en' ? 'EN' : 'বাংলা'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Light/Dark theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setNotifOpen(true);
                loadNotifications();
              }}
              aria-label="Open notifications"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-teal-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Global Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Global Clinical Search"
        subtitle="Search across authorized doctors, patients, appointments, and departments"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type name, code (APT-1001, MC-2026...), or specialty..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            />
          </div>

          {searchResults ? (
            <div className="space-y-4 max-h-96 overflow-y-auto text-xs">
              {searchResults.doctors.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-500 dark:text-slate-400 mb-1.5">Doctors</p>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                    {searchResults.doctors.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          onNavigate('doctors');
                          setSearchOpen(false);
                        }}
                        className="w-full px-3 py-2.5 text-left flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <span className="font-medium text-slate-900 dark:text-slate-100">{d.fullName}</span>
                        <span className="text-slate-500">{d.departmentName} · Room {d.roomNumber}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.patients.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-500 dark:text-slate-400 mb-1.5">Patients</p>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                    {searchResults.patients.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onNavigate('patients');
                          setSearchOpen(false);
                        }}
                        className="w-full px-3 py-2.5 text-left flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <span className="font-medium text-slate-900 dark:text-slate-100">{p.fullName}</span>
                        <span className="font-mono text-slate-500">{p.patientCode} · {p.bloodGroup}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.appointments.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-500 dark:text-slate-400 mb-1.5">Appointments</p>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                    {searchResults.appointments.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          onNavigate('appointments');
                          setSearchOpen(false);
                        }}
                        className="w-full px-3 py-2.5 text-left flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <span>
                          <span className="font-mono text-slate-500 mr-2">{a.appointmentCode}</span>
                          <span className="font-medium text-slate-900 dark:text-slate-100">{a.patientName}</span>
                        </span>
                        <StatusIndicator status={a.status} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.doctors.length === 0 &&
                searchResults.patients.length === 0 &&
                searchResults.appointments.length === 0 &&
                searchResults.departments.length === 0 && (
                  <p className="text-center py-6 text-slate-500">No matching records found for "{searchQuery}".</p>
                )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-4 text-center">
              Start typing to query authorized hospital records in real time.
            </p>
          )}
        </div>
      </Modal>

      {/* Notifications Modal */}
      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifications"
        subtitle="Real-time clinical and scheduling alerts for your account"
      >
        <div className="space-y-3">
          {notifications.length > 0 && unreadCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                Mark all as read
              </button>
            </div>
          )}
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">No notifications yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 text-xs ${n.isRead ? 'opacity-70' : 'bg-teal-50/40 dark:bg-teal-950/20'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{n.title}</span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {new Date(n.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
