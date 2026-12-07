import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/apiClient';
import { useDataSource } from './useDataSource';

/** The owner's saved settings (live mode only; the demo has none). `save(patch)` merges a partial change. */
export function useSettings() {
  const ds = useDataSource();
  const [state, setState] = useState({ settings: null, meta: null, loading: true, error: null });

  const load = useCallback(async () => {
    if (ds.mode !== 'live') { setState({ settings: null, meta: null, loading: ds.mode === 'checking', error: null }); return; }
    try {
      const r = await api.settings();
      setState({ settings: r.settings, meta: r.meta, loading: false, error: null });
    } catch (error) {
      setState({ settings: null, meta: null, loading: false, error });
    }
  }, [ds.mode, ds.version]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  const save = useCallback(async (patch) => {
    const r = await api.saveSettings(patch);
    setState((s) => ({ ...s, settings: r.settings }));
    return r.settings;
  }, []);

  return { ...state, isLive: ds.mode === 'live', save, reload: load };
}
