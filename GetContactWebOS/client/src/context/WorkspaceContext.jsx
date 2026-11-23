import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from './AuthContext.jsx';

const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const { authenticated } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(
    async ({ silent = false } = {}) => {
      if (!authenticated) return null;
      if (!silent) setLoading(true);
      try {
        const data = await api.accounts();
        if (!mounted.current) return null;
        setAccounts(data.accounts || []);
        setActive(data.active || null);
        setError(null);
        return data;
      } catch (requestError) {
        if (mounted.current) setError(requestError.message);
        return null;
      } finally {
        if (mounted.current) setLoading(false);
      }
    },
    [authenticated],
  );

  useEffect(() => {
    if (authenticated) refresh();
    if (!authenticated) {
      setAccounts([]);
      setActive(null);
      setLoading(false);
    }
  }, [authenticated, refresh]);

  const activeAccount = useMemo(
    () => accounts.find((account) => account.name === active) || null,
    [accounts, active],
  );

  /**
   * The account a lookup can actually use: the explicitly activated one, or —
   * as long as exactly one credential is stored — that single account without
   * requiring the user to visit the Accounts page first.
   */
  const readyAccount = useMemo(
    () => activeAccount || (accounts.length === 1 ? accounts[0] : null),
    [activeAccount, accounts],
  );

  const value = useMemo(
    () => ({
      accounts,
      active,
      activeAccount,
      readyAccount,
      loading,
      error,
      refresh,
      hasAccounts: accounts.length > 0,
    }),
    [accounts, active, activeAccount, readyAccount, loading, error, refresh],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return value;
}
