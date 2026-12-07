import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/apiClient';
import { useDataSource } from './useDataSource';

/** The saved pricing rules in priority order (live mode only; the demo has none). */
export function useRules() {
  const ds = useDataSource();
  const [state, setState] = useState({ rules: [], loading: true, error: null });

  const load = useCallback(async () => {
    if (ds.mode !== 'live') { setState({ rules: [], loading: ds.mode === 'checking', error: null }); return; }
    try {
      const r = await api.rules.list();
      setState({ rules: r.rules, loading: false, error: null });
    } catch (error) {
      setState({ rules: [], loading: false, error });
    }
  }, [ds.mode, ds.version]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);
  const setRules = useCallback((rules) => setState((s) => ({ ...s, rules })), []);
  return { ...state, isLive: ds.mode === 'live', reload: load, setRules };
}
