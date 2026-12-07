import { useSyncExternalStore } from 'react';
import { dataSourceStore } from '../data/dataSourceStore';

export function useDataSource() {
  const s = useSyncExternalStore(dataSourceStore.subscribe, dataSourceStore.getSnapshot);
  return { ...s, isLive: s.mode === 'live', isDemo: s.mode === 'demo', recheck: () => dataSourceStore.detect() };
}
