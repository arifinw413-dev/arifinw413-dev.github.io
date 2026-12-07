import { recentOrders } from '../data/dashboard';
import { delay } from './http';

/** Order management. MOCK ONLY. Future: GET /orders, POST /orders/:id/supplier-checkout */
export const orderService = {
  async getRecentOrders() {
    await delay(150);
    return recentOrders;
  },
};
