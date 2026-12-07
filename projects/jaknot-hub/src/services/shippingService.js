import { delay } from './http';

/** Shipping. MOCK ONLY. Future: GET /shipping/couriers, GET /shipping/tracking/:resi */
export const shippingService = {
  async getRouting() {
    await delay(100);
    return {
      store: { name: 'JaknotStore Official', url: 'shopee.co.id/jaknotstore' },
      originNode: 'Jakarta Barat (JKN Pusat Daan Mogot)',
      transit: 'Transit 0km',
      couriers: ['J&T Express', 'SiCepat', 'Anteraja'],
    };
  },
};
