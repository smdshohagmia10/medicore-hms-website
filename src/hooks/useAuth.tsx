import React, { createContext, useCallback, useContext, useState } from 'react';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import type { DoctorDTO, PatientDTO, UserDTO } from '../types/hms.ts';

interface AuthContextValue {
  user: UserDTO | null;
  doctorProfile: DoctorDTO | null;
  patientProfile: PatientDTO | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  registerPatient: (payload: Record<string, unknown>) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [doctorProfile, setDoctorProfile] = useState<DoctorDTO | null>(null);
  const [patientProfile, setPatientProfile] = useState<PatientDTO | null>(null);
  const [loading, setLoading] = useState(false);

  const refreshProfile = useCallback(async () => {
    const me = await apiRequest<{
      user: UserDTO;
      doctorProfile: DoctorDTO | null;
      patientProfile: PatientDTO | null;
    }>('/api/auth/me');
    setUser(me.user);
    setDoctorProfile(me.doctorProfile);
    setPatientProfile(me.patientProfile);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      try {
        const res = await apiRequest<{ token: string; user: UserDTO }>('/api/auth/login', {
          method: 'POST',
          body: { email, password },
        });
        setAuthToken(res.token);
        await refreshProfile();
      } finally {
        setLoading(false);
      }
    },
    [refreshProfile]
  );

  const registerPatient = useCallback(
    async (payload: Record<string, unknown>) => {
      setLoading(true);
      try {
        const res = await apiRequest<{ token: string; user: UserDTO; patient: PatientDTO }>(
          '/api/auth/register',
          {
            method: 'POST',
            body: payload,
          }
        );
        setAuthToken(res.token);
        setUser(res.user);
        setPatientProfile(res.patient);
        setDoctorProfile(null);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore error on logout
    } finally {
      setAuthToken(null);
      setUser(null);
      setDoctorProfile(null);
      setPatientProfile(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, doctorProfile, patientProfile, loading, login, registerPatient, logout, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
