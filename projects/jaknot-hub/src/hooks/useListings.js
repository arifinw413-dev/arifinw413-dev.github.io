import { useSyncExternalStore } from 'react';
import { listingStore } from '../data/listingStore';

/** Session-level listing overrides: { [sku]: 'draft' | 'published_demo' } */
export function useListings() {
  return useSyncExternalStore(listingStore.subscribe, listingStore.getSnapshot);
}
