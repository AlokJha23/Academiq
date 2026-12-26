import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { User, TeacherProfile, StudentProfile, Role } from '../types';
import { api, getAccessToken, refreshSession, setAccessToken } from '../services/api';
import { initPersistentBrowserStorage, OfflineStorageEngine } from '../services/offlineStorage';
import { SchoolFeatureKey, normalizeFeatureKeys } from '../utils/featureFlags';

interface AuthContextType {
  user: User | null;
  teacher: TeacherProfile | null;
  student: StudentProfile | null;
  parentChildren: StudentProfile[];
  isDemo: boolean;
  role: Role | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  mustChangePassword: boolean;
  unreadNotifsCount: number;
  enabledFeatures: SchoolFeatureKey[];
  authError: string | null;
  clearAuthError: () => void;
  hasFeature: (feature: SchoolFeatureKey) => boolean;
  resetPassword: (email: string) => Promise<void>;
  loginTeacher: (identifier: string, pass: string) => Promise<void>;
  signupTeacher: (payload: any) => Promise<void>;
  loginStudent: (identifier: string, pass: string) => Promise<void>;
  loginParent: (identifier: string, pass: string) => Promise<void>;
  loginDemo: (role: 'TEACHER' | 'STUDENT' | 'PARENT') => Promise<void>;
  logout: () => Promise<void>;
  logoutAllDevices: () => Promise<void>;
  changePassword: (payload: { current_password?: string; new_password: string; confirm_password?: string }) => Promise<void>;
  refreshAuth: () => Promise<void>;
  setMustChangePassword: (val: boolean) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const LOGOUT_SIGNAL_KEY = 'academiq_logout_at';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [teacher, setTeacher] = useState<TeacherProfile | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [parentChildren, setParentChildren] = useState<StudentProfile[]>([]);
  const [isDemo, setIsDemo] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [mustChangePassword, setMustChangePassword] = useState<boolean>(false);
  const [unreadNotifsCount, setUnreadNotifsCount] = useState<number>(0);
  const [enabledFeatures, setEnabledFeatures] = useState<SchoolFeatureKey[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const authSeqRef = useRef<number>(0);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Clears in-memory access token & active UI state (never writes JWT to localStorage)
  const clearSessionState = useCallback(() => {
    setAccessToken(null);
    try {
      localStorage.removeItem('edupulse_token');
      localStorage.removeItem('edupulse_auth_state');
    } catch {
      // ignore
    }
    setUser(null);
    setTeacher(null);
    setStudent(null);
    setParentChildren([]);
    setIsDemo(false);
    setMustChangePassword(false);
    setUnreadNotifsCount(0);
    setEnabledFeatures([]);
  }, []);

  const applyAuthPayload = useCallback((res: any) => {
    if (res?.token) {
      setAccessToken(res.token);
    }
    // Strip JWT before storing any offline UI snapshot
    try {
      const { token: _omitToken, ...safeSnapshot } = res || {};
      localStorage.setItem('edupulse_auth_state', JSON.stringify(safeSnapshot));
    } catch {
      // ignore
    }
    setUser(res.user);
    setTeacher(res.teacher || null);
    setStudent(res.student || null);
    setParentChildren(Array.isArray(res.parent_children) ? res.parent_children : []);
    setIsDemo(!!res.is_demo);
    setMustChangePassword(!!res.must_change_password);
    setEnabledFeatures(normalizeFeatureKeys(res.enabled_features));
  }, []);

  const refreshAuth = useCallback(async () => {
    const seq = ++authSeqRef.current;
    try {
      // Bootstrap fresh access token from HttpOnly rotating refresh cookie on page load
      if (!getAccessToken()) {
        await refreshSession();
      }
      if (!getAccessToken()) {
        if (seq === authSeqRef.current) {
          clearSessionState();
          setIsLoading(false);
        }
        return;
      }

      const data = await api.getMe();
      if (seq !== authSeqRef.current) return;
      if (data?.user) {
        if (data.user.role?.toUpperCase() !== 'PARENT') {
          OfflineStorageEngine.upsertAuthenticatedSnapshot(data);
        }
        setUser(data.user);
        setTeacher(data.teacher || null);
        setStudent(data.student || null);
        setParentChildren(Array.isArray(data.parent_children) ? data.parent_children : []);
        setIsDemo(!!data.is_demo);
        setMustChangePassword(!!data.must_change_password);
        setUnreadNotifsCount(data.unreadNotifications || 0);
        setEnabledFeatures(normalizeFeatureKeys(data.enabled_features));
      } else {
        clearSessionState();
      }
    } catch (err: any) {
      if (seq !== authSeqRef.current) return;
      const status = err?.status;
      if (!status || status === 401 || status === 403 || status === 404) {
        clearSessionState();
      }
    } finally {
      if (seq === authSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [clearSessionState]);

  const syncUnreadNotifications = useCallback(async () => {
    if (!getAccessToken()) return;
    try {
      const list = await api.getNotifications();
      if (Array.isArray(list)) {
        setUnreadNotifsCount(list.filter((n: any) => !n.is_read).length);
      }
    } catch {
      // Ignore background sync errors
    }
  }, []);

  // Listen for auth expiration events & cross-tab logout signals
  useEffect(() => {
    const handleAuthExpired = () => {
      authSeqRef.current += 1;
      clearSessionState();
      setIsLoading(false);
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === LOGOUT_SIGNAL_KEY && e.newValue) {
        handleAuthExpired();
      }
    };
    window.addEventListener('academiq:auth-expired', handleAuthExpired);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('academiq:auth-expired', handleAuthExpired);
      window.removeEventListener('storage', handleStorage);
    };
  }, [clearSessionState]);

  useEffect(() => {
    if (!user) return;
    let lastFocusSyncAt = Date.now();
    const handleNotifEvent = () => {
      syncUnreadNotifications();
    };
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastFocusSyncAt < 30000) return;
      lastFocusSyncAt = now;
      syncUnreadNotifications();
      refreshAuth();
    };
    window.addEventListener('academiq:notifications-updated', handleNotifEvent);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncUnreadNotifications();
      }
    }, 60000);

    return () => {
      window.removeEventListener('academiq:notifications-updated', handleNotifEvent);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(interval);
    };
  }, [user, syncUnreadNotifications, refreshAuth]);

  // Hydrate durable IndexedDB storage first, then restore active session via HttpOnly refresh cookie
  useEffect(() => {
    let active = true;
    (async () => {
      await initPersistentBrowserStorage().catch(() => {});
      if (!active) return;
      await refreshAuth();
    })();
    return () => {
      active = false;
    };
  }, [refreshAuth]);

  const resetPassword = async (_email: string) => {
    throw new Error(
      'External email reset is disabled. Please ask your School Principal or Platform Administrator to reset your temporary password.'
    );
  };

  const loginTeacher = async (identifier: string, pass: string) => {
    setAuthError(null);
    authSeqRef.current += 1;
    const res = await api.teacherLogin(identifier.trim(), pass);
    if (!res?.token) {
      throw new Error('Authentication token missing from server response.');
    }
    authSeqRef.current += 1;
    applyAuthPayload(res);
    syncUnreadNotifications();
  };

  const signupTeacher = async (payload: any) => {
    setAuthError(null);
    if (!payload.faculty_passcode) {
      throw new Error('Security Gate: Faculty Authorization Passcode is required to register as a Teacher.');
    }
    await api.verifyTeacherPasscode(payload.faculty_passcode);

    authSeqRef.current += 1;
    const res = await api.teacherSignup(payload);
    if (!res?.token) {
      throw new Error('Authentication token missing from server response.');
    }
    authSeqRef.current += 1;
    applyAuthPayload({ ...res, must_change_password: false });
    syncUnreadNotifications();
  };

  const loginStudent = async (identifier: string, pass: string) => {
    setAuthError(null);
    authSeqRef.current += 1;
    const res = await api.studentLogin(identifier.trim(), pass);
    if (!res?.token) {
      throw new Error('Authentication token missing from server response.');
    }
    authSeqRef.current += 1;
    applyAuthPayload(res);
    syncUnreadNotifications();
  };

  const loginParent = async (identifier: string, pass: string) => {
    setAuthError(null);
    authSeqRef.current += 1;
    const res = await api.parentLogin(identifier.trim(), pass);
    if (!res?.token) {
      throw new Error('Authentication token missing from server response.');
    }
    authSeqRef.current += 1;
    applyAuthPayload({ ...res, must_change_password: false });
    syncUnreadNotifications();
  };

  const loginDemo = async (demoRole: 'TEACHER' | 'STUDENT' | 'PARENT') => {
    setAuthError(null);
    authSeqRef.current += 1;
    const res = await api.demoLogin(demoRole);
    if (!res?.token) {
      throw new Error('Demo login failed to return a session token.');
    }
    authSeqRef.current += 1;
    applyAuthPayload({ ...res, is_demo: true, must_change_password: false });
    syncUnreadNotifications();
  };

  const logout = async () => {
    authSeqRef.current += 1;
    await api.logout();
    try {
      localStorage.setItem(LOGOUT_SIGNAL_KEY, String(Date.now()));
    } catch {
      // ignore
    }
    clearSessionState();
  };

  const logoutAllDevices = async () => {
    authSeqRef.current += 1;
    try {
      await api.logoutAllDevices();
    } catch {
      // Clear local session regardless
    } finally {
      try {
        localStorage.setItem(LOGOUT_SIGNAL_KEY, String(Date.now()));
      } catch {
        // ignore
      }
      clearSessionState();
    }
  };

  const changePassword = async (payload: {
    current_password?: string;
    new_password: string;
    confirm_password?: string;
  }) => {
    await api.changePassword(payload);
    setMustChangePassword(false);
    if (user) {
      setUser({ ...user, must_change_password: false });
    }
  };

  const role = user ? user.role : null;
  const isAuthenticated = !!user;
  const hasFeature = useCallback(
    (feature: SchoolFeatureKey) => enabledFeatures.includes(feature),
    [enabledFeatures]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        teacher,
        student,
        parentChildren,
        role,
        isAuthenticated,
        isLoading,
        mustChangePassword,
        isDemo,
        unreadNotifsCount,
        enabledFeatures,
        authError,
        clearAuthError,
        hasFeature,
        resetPassword,
        loginTeacher,
        signupTeacher,
        loginStudent,
        loginParent,
        loginDemo,
        logout,
        logoutAllDevices,
        changePassword,
        refreshAuth,
        setMustChangePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
