import { api } from '../services/apiClient.js';

/**
 * Decides whether the app shows LIVE data (backend running) or DEMO data (backend offline).
 * Snapshot: { mode: 'checking' | 'live' | 'demo', version }. `version` increases whenever the
 * data should be reloaded (after an import, or when the mode changes).
 * Set VITE_USE_MOCK_SERVICES=true to force demo data.
 */
const FORCE_DEMO = import.meta.env?.VITE_USE_MOCK_SERVICES === 'true';
const RECHECK_MS = 5000;

const listeners = new Set();
let snapshot = { mode: FORCE_DEMO ? 'demo' : 'checking', version: 0 };
let inflight = null;
let timer = null;

const emit = () => listeners.forEach((fn) => fn());
const update = (patch) => {
  snapshot = { ...snapshot, ...patch };
  emit();
};

function detect() {
  if (FORCE_DEMO) return Promise.resolve('demo');
  if (inflight) return inflight;
  inflight = api
    .isOnline()
    .then((online) => {
      const mode = online ? 'live' : 'demo';
      if (mode !== snapshot.mode) update({ mode, version: snapshot.version + 1 });
      return mode;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

function schedule() {
  clearTimeout(timer);
  if (FORCE_DEMO || !listeners.size) return;
  timer = setTimeout(async () => {
    await detect();
    schedule();
  }, snapshot.mode === 'live' ? RECHECK_MS * 6 : RECHECK_MS);
}

export const dataSourceStore = {
  subscribe(fn) {
    listeners.add(fn);
    if (listeners.size === 1) {
      if (snapshot.mode === 'checking') detect();
      schedule();
    }
    return () => {
      listeners.delete(fn);
      if (!listeners.size) clearTimeout(timer);
    };
  },
  getSnapshot: () => snapshot,
  /** Resolves with 'live' or 'demo' once the first check is done. */
  ready: () => (snapshot.mode === 'checking' ? detect() : Promise.resolve(snapshot.mode)),
  detect,
  /** Ask every data hook to reload from the backend. */
  bumpVersion: () => update({ version: snapshot.version + 1 }),
};
