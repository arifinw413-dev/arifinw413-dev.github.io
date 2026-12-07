import { useEffect, useState, useSyncExternalStore } from 'react';
import { syncStore } from '../data/syncStore';
import { integrationDefaults } from '../data/integrations';
import { formatRelative } from '../utils/time';

/** Integration connection state + "x min ago" labels that tick every 20s. */
export function useSyncStatus() {
  const synced = useSyncExternalStore(syncStore.subscribe, syncStore.getSnapshot);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(id);
  }, []);
  return {
    supplier: { ...integrationDefaults.supplier, syncedAgo: formatRelative(synced.supplier, now) },
    shopee: { ...integrationDefaults.shopee, syncedAgo: formatRelative(synced.shopee, now) },
    markSynced: syncStore.markSynced,
  };
}
