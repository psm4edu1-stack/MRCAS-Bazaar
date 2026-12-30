import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { adminRequest, getStoredToken, setStoredToken } from '../services/apiClient';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [authMode, setAuthMode] = useState('unconfigured');
  const [dataMode, setDataMode] = useState('unconfigured');
  const [loading, setLoading] = useState(true);

  const bootstrapSession = useCallback(async () => {
    setLoading(true);
    try {
      const modeRes = await adminRequest('/admin/auth/mode');
      setAuthMode(modeRes.authMode);
      setDataMode(modeRes.dataMode);

      const token = getStoredToken();
      if (!token) {
        setAdmin(null);
        return;
      }

      const me = await adminRequest('/admin/auth/me');
      if (getStoredToken() !== token) return;
      setAdmin(me.admin);
      setAuthMode(me.authMode);
      setDataMode(me.dataMode);
    } catch {
      setStoredToken('');
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  const login = useCallback(async ({ email, password, rememberMe }) => {
    const res = await adminRequest('/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, rememberMe }),
    });
    setStoredToken(res.token, rememberMe);
    setAdmin(res.admin);
    setAuthMode(res.authMode);
    setDataMode(res.dataMode);
    return res.admin;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await adminRequest('/admin/auth/logout', { method: 'POST' });
      }
    } catch {
      window.alert('Server sign-out could not be confirmed. Contact your administrator.');
    } finally {
      setStoredToken('');
      setAdmin(null);
    }
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        authMode,
        dataMode,
        loading,
        login,
        logout,
        refreshSession: bootstrapSession,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
