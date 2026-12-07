import { api, ApiError } from './apiClient';
import { dataSourceStore } from '../data/dataSourceStore';

/**
 * Shared, polled view of the backend's supplier connection + import job.
 * Polling starts with the first subscriber and stops with the last (so it never runs in demo mode).
 */
const listeners = new Set();
let state = { backend: 'unknown', connection: null, job: null, error: null, busy: null };
let timer = null; let polling = false; let wasRunning = false; let onFinished = () => {};
const emit = () => listeners.forEach((fn) => fn());
const set = (patch) => { state = { ...state, ...patch }; emit(); };

async function refresh() {
  if (polling) return;
  polling = true;
  try {
    const s = await api.supplierStatus();
    const running = s.import.status === 'running';
    set({ backend: 'online', connection: s.connection, job: s.import.status === 'idle' ? s.latestJob && { ...s.import, ...jobFromRow(s.latestJob), status: s.latestJob.status } : s.import, error: null });
    if (wasRunning && !running) { dataSourceStore.bumpVersion(); onFinished(state.job); }
    wasRunning = running;
  } catch (e) {
    set({ backend: e instanceof ApiError && e.status === 0 ? 'offline' : 'online', error: e.message });
  } finally { polling = false; }
}
const jobFromRow = (r) => ({ jobId: r.id, limit: r.limit, discovered: r.discovered, created: r.created, updated: r.updated, unchanged: r.unchanged, skipped: r.skipped, errors: r.errors, stopReason: r.stopReason, startedAt: r.startedAt, finishedAt: r.finishedAt, categoryName: r.categoryName, page: 0 });

function schedule() {
  clearTimeout(timer);
  if (!listeners.size) return;
  timer = setTimeout(async () => { await refresh(); schedule(); }, state.job?.status === 'running' ? 1200 : 3000);
}

async function act(name, fn) {
  set({ busy: name, error: null });
  try { await fn(); await refresh(); return { ok: true }; }
  catch (e) { set({ error: e.message, errorCode: e.code, errorDetails: e.details }); return { ok: false, error: e }; }
  finally { set({ busy: null }); schedule(); }
}

export const supplierLiveStore = {
  subscribe(fn) {
    listeners.add(fn);
    if (listeners.size === 1) { refresh().then(schedule); }
    return () => { listeners.delete(fn); if (!listeners.size) clearTimeout(timer); };
  },
  getSnapshot: () => state,
  refresh,
  setOnFinished(fn) { onFinished = fn || (() => {}); },
  connect: () => act('connect', () => api.connect(false)),
  confirmLogin: () => act('confirm', () => api.connect(true)),
  disconnect: () => act('disconnect', () => api.disconnect()),
  startImport: (opts) => act('import', () => api.startImport(opts)),
  cancelImport: () => act('cancel', () => api.cancelImport()),
  clearError: () => set({ error: null, errorCode: null, errorDetails: null }),
};
