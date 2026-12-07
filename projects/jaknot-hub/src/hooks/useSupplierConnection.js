import { useSyncExternalStore } from 'react';
import { supplierLiveStore } from '../services/supplierLiveStore';

export function useSupplierConnection() {
  const s = useSyncExternalStore(supplierLiveStore.subscribe, supplierLiveStore.getSnapshot);
  return { ...s, actions: supplierLiveStore };
}
