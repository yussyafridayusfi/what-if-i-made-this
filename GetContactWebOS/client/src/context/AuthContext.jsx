import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const check = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.authStatus();
      setAuthenticated(Boolean(data.authenticated));
    } catch (requestError) {
      setError(requestError.message);
      setAuthenticated(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    check();
    const onUnauthorized = () => setAuthenticated(false);
    window.addEventListener('gtc:unauthorized', onUnauthorized);
    return () => window.removeEventListener('gtc:unauthorized', onUnauthorized);
  }, [check]);

  const login = useCallback(async (token) => {
    setError(null);
    const data = await api.login(token);
    setAuthenticated(Boolean(data.authenticated));
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setAuthenticated(false);
    }
  }, []);

  const value = useMemo(
    () => ({ authenticated, loading, error, login, logout, check }),
    [authenticated, loading, error, login, logout, check],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
