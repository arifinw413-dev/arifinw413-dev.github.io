import axios from 'axios';

/**
 * Shared Axios instance, PREPARED for the future backend. Nothing in the app calls it yet:
 * every service below returns mock data. Supplier / Shopee credentials must live on the
 * backend only; the frontend talks to our own API and never holds those secrets.
 */
/** Set VITE_USE_MOCK_SERVICES=true to force demo data even when the backend is running. */
export const USE_MOCK_SERVICES = import.meta.env?.VITE_USE_MOCK_SERVICES === 'true';

export const http = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.response.use(
  (res) => res,
  (error) => Promise.reject(new Error(error?.response?.data?.message || error.message || 'Request failed')),
);

/** Simulated network latency for mock services. */
export const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
