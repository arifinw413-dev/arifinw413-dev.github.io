import { useCallback, useState } from 'react';
import { shopeeService, productService, PUBLISH_STEPS } from '../services';
import { listingStore } from '../data/listingStore';
import { useToast } from '../components/common/Toast';
import { getStockStatus } from '../utils/catalog';

/** Demo publish flow for the Product Details page: save draft + simulated "Push Shopee". */
export function usePublish(product, pricing) {
  const toast = useToast();
  const [stepIndex, setStepIndex] = useState(-1);
  const [busy, setBusy] = useState(null); // null | 'draft' | 'publish' | 'sync'

  const saveDraft = useCallback(async () => {
    if (busy) return;
    setBusy('draft');
    try {
      await productService.saveDraft(product, pricing);
      if (!['listed', 'published_demo'].includes(listingStore.getSnapshot()[product.sku])) {
        listingStore.set(product.sku, 'draft');
      }
      toast.show({ tone: 'success', title: 'Draft saved (demo)', body: 'Stored in this browser session only.' });
    } finally {
      setBusy(null);
    }
  }, [busy, product, pricing, toast]);

  const pushToShopee = useCallback(async () => {
    if (busy) return;
    if (getStockStatus(product.stock, product.availability) === 'out') {
      toast.show({ tone: 'error', title: 'Cannot publish', body: 'The supplier shows this product as out of stock.' });
      return;
    }
    setBusy('publish');
    try {
      const res = await shopeeService.publishListing(product, pricing, (i) => setStepIndex(i));
      listingStore.set(product.sku, 'published_demo');
      toast.show({ tone: 'warning', title: 'DEMO MODE: simulated publish complete', body: res.message });
    } finally {
      setStepIndex(-1);
      setBusy(null);
    }
  }, [busy, product, pricing, toast]);

  const syncSupplier = useCallback(async () => {
    if (busy) return;
    setBusy('sync');
    try {
      await shopeeService.syncNow();
      toast.show({ tone: 'info', title: 'Demo sync finished', body: 'Supplier data was refreshed from mock data.' });
    } finally {
      setBusy(null);
    }
  }, [busy, toast]);

  return {
    busy,
    stepIndex,
    stepLabel: stepIndex >= 0 ? PUBLISH_STEPS[stepIndex] : null,
    stepCount: PUBLISH_STEPS.length,
    saveDraft,
    pushToShopee,
    syncSupplier,
  };
}
