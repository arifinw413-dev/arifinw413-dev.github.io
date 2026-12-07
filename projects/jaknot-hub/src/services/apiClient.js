/**
 * Client for the JAKNOT HUB backend (server/). Plain fetch, same-origin by default:
 * the Vite dev server proxies /api to http://127.0.0.1:3001 (see vite.config.js).
 * It never handles supplier credentials: the backend owns the browser session.
 */
const BASE = (import.meta.env?.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(method, path, { body, query, timeoutMs } = {}) {
  const qs = query ? `?${new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== '' && v !== null))}` : '';
  let res;
  try {
    res = await fetch(`${BASE}${path}${qs}`, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined });
  } catch (e) {
    if (e?.name === 'TimeoutError') throw new ApiError(0, 'TIMEOUT', 'Permintaan terlalu lama. Coba lagi dengan pertanyaan yang lebih singkat.');
    throw new ApiError(0, 'NETWORK', 'Cannot reach the backend. Start it with "npm run dev" inside the server folder.');
  }
  let json = null;
  try { json = await res.json(); } catch { /* non-JSON body */ }
  if (!res.ok) throw new ApiError(res.status, json?.error?.code || 'HTTP_ERROR', json?.error?.message || `Request failed (${res.status})`, json?.error?.details);
  if (json === null) throw new ApiError(res.status, 'BAD_RESPONSE', 'The backend returned something that is not JSON.');
  return json;
}

/** POST that answers with a file: saves it through the browser and resolves with its name. */
async function download(path, body) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the backend. Start it with "npm run dev" inside the server folder.');
  }
  if (!res.ok) {
    let json = null;
    try { json = await res.json(); } catch { /* non-JSON body */ }
    throw new ApiError(res.status, json?.error?.code || 'HTTP_ERROR', json?.error?.message || `Request failed (${res.status})`, json?.error?.details);
  }
  const disposition = res.headers.get('Content-Disposition') || '';
  const filename = (disposition.match(/filename="([^"]+)"/) || [])[1] || 'tiktok-export.xlsx';
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return { filename };
}

export const api = {
  /** true only if a JAKNOT HUB backend answers (a random web server returning HTML does not count). */
  async isOnline() {
    try { return (await request('GET', '/health')).status === 'ok'; } catch { return false; }
  },
  products: (query) => request('GET', '/products', { query }),
  productStats: () => request('GET', '/products/stats'),
  // Local AI analyst (read-only). The browser only talks to this backend, never to Ollama.
  aiHealth: () => request('GET', '/ai/health'),
  aiChat: (message, history) => request('POST', '/ai/chat', { body: { message, ...(history?.length ? { history } : {}) }, timeoutMs: 180000 }),
  categories: () => request('GET', '/categories'),
  supplierStatus: () => request('GET', '/supplier/status'),
  connect: (confirmLoggedIn = false) => request('POST', '/supplier/connect', { body: { confirmLoggedIn } }),
  disconnect: () => request('POST', '/supplier/disconnect', { body: {} }),
  startImport: ({ categoryName, limit, categoryUrl }) => request('POST', '/supplier/import', { body: { categoryName, limit, ...(categoryUrl ? { categoryUrl } : {}) } }),
  cancelImport: () => request('POST', '/supplier/import/cancel', { body: {} }),
  importStatus: () => request('GET', '/supplier/import/status'),
  settings: () => request('GET', '/settings'),
  saveSettings: (patch) => request('PUT', '/settings', { body: patch }),
  integrations: () => request('GET', '/integrations'),
  rules: {
    list: () => request('GET', '/rules'),
    create: (body) => request('POST', '/rules', { body }),
    update: (id, body) => request('PUT', `/rules/${id}`, { body }),
    remove: (id) => request('DELETE', `/rules/${id}`),
    move: (id, direction) => request('POST', `/rules/${id}/move`, { body: { direction } }),
  },
  markLive: (productId, marketplace, live) => request('POST', `/products/${productId}/live`, { body: { marketplace, live } }),
  shopee: {
    categories: () => request('GET', '/export/shopee/categories'),
    suggest: (productIds) => request('POST', '/export/shopee/suggest', { body: { productIds } }),
    exportFile: (body) => download('/export/shopee', body),
  },
  setImages: (productId, prefs) => request('PUT', `/products/${productId}/images`, { body: prefs }),
  tiktok: {
    categories: () => request('GET', '/export/tiktok/categories'),
    requirements: (category) => request('GET', '/export/tiktok/requirements', { query: { category } }),
    suggest: (productIds) => request('POST', '/export/tiktok/suggest', { body: { productIds } }),
    exportFile: (body) => download('/export/tiktok', body),
    markLive: (productId, live) => request('POST', `/products/${productId}/tiktok-live`, { body: { live } }),
  },
};
