import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, license: null });

  const refresh = useCallback(async () => {
    try {
      const data = await api('/me');
      setState({ loading: false, user: data.user, license: data.license });
    } catch {
      setState({ loading: false, user: null, license: null });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const activate = useCallback(async (key, name) => {
    const data = await api('/auth/activate', { method: 'POST', body: { key, name } });
    setState({ loading: false, user: data.user, license: data.license });
    return data;
  }, []);

  const startTrial = useCallback(async (name) => {
    const data = await api('/auth/trial', { method: 'POST', body: { name } });
    setState({ loading: false, user: data.user, license: data.license });
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setState({ loading: false, user: null, license: null });
    }
  }, []);

  const value = useMemo(
    () => ({ ...state, refresh, activate, startTrial, logout }),
    [state, refresh, activate, startTrial, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ICEBACK DEVICE CARE` : 'ICEBACK DEVICE CARE';
  }, [title]);
}

export { AuthContext };
