import React, { useEffect, useState } from 'react';
import { AuthPortal } from './components/auth/AuthPortal.tsx';
import { RoleDashboard } from './components/dashboards/RoleDashboards.tsx';
import { AppShell, type NavSection } from './components/layout/AppShell.tsx';
import { AppointmentsModule } from './components/modules/AppointmentsModule.tsx';
import { BillingServicesModule } from './components/modules/BillingServicesModule.tsx';
import { ClinicalRecordsModule } from './components/modules/ClinicalRecordsModule.tsx';
import { DepartmentsUsersModule } from './components/modules/DepartmentsUsersModule.tsx';
import { DoctorsModule } from './components/modules/DoctorsModule.tsx';
import { PatientsModule } from './components/modules/PatientsModule.tsx';
import { ReportsAuditModule, SettingsModule } from './components/modules/ReportsAuditModule.tsx';
import { ToastBanner } from './components/ui/Primitives.tsx';
import { AuthProvider, useAuth } from './hooks/useAuth.tsx';
import { LocaleProvider } from './hooks/useLocale.tsx';
import { ThemeProvider } from './hooks/useTheme.tsx';

function MediCoreWorkspace() {
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    setActiveSection('overview');
  }, [user?.id]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  };

  if (!user) {
    return (
      <>
        <AuthPortal />
        {toast && (
          <ToastBanner message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />
        )}
      </>
    );
  }

  return (
    <>
      <AppShell activeSection={activeSection} onNavigate={setActiveSection}>
        {activeSection === 'overview' && <RoleDashboard onNavigate={setActiveSection} onToast={showToast} />}
        {activeSection === 'appointments' && <AppointmentsModule onToast={showToast} />}
        {activeSection === 'doctors' && <DoctorsModule onToast={showToast} />}
        {activeSection === 'patients' && <PatientsModule onToast={showToast} />}
        {activeSection === 'clinical' && <ClinicalRecordsModule onToast={showToast} />}
        {activeSection === 'billing' && <BillingServicesModule onToast={showToast} />}
        {activeSection === 'departments' && <DepartmentsUsersModule onToast={showToast} />}
        {activeSection === 'reports' && <ReportsAuditModule onToast={showToast} />}
        {activeSection === 'settings' && <SettingsModule onToast={showToast} />}
      </AppShell>
      {toast && (
        <ToastBanner message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />
      )}
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <AuthProvider>
          <MediCoreWorkspace />
        </AuthProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}
