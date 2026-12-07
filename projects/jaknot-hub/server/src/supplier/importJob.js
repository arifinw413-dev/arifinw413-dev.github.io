import { AppError, BlockedError, ConflictError } from '../lib/errors.js';
import { normalizeScraped } from './parse.js';

/**
 * Runs one import at a time. The "source" is an interface (the Playwright connector in production,
 * a fake in tests):
 *   openUrl(url) · readListing() -> raw items[] · goNext() -> boolean · readDetail(url) -> raw detail
 */
export function createImportManager({ productRepo, importRepo, getSource, getSelectors, limitMax = 100, maxPages = 20, logger }) {
  let state = idle();
  let cancelRequested = false;
  let running = null;

  function idle() {
    return { status: 'idle', jobId: null, limit: 0, discovered: 0, created: 0, updated: 0, unchanged: 0, skipped: 0, errors: [], stopReason: null, categoryName: null, startedAt: null, finishedAt: null, page: 0 };
  }
  const processed = () => state.created + state.updated + state.unchanged;
  const addError = (e) => { if (state.errors.length < 50) state.errors.push(e); };
  const persist = () => { if (state.jobId) importRepo.save(state.jobId, state); };

  async function run({ categoryName, categoryUrl, limit }) {
    const selectors = getSelectors();
    const source = getSource();
    const seen = new Set();
    try {
      if (categoryUrl) await source.openUrl(categoryUrl);
      let pages = 0;
      while (processed() < limit && pages < maxPages) {
        if (cancelRequested) break;
        const items = await source.readListing();
        pages += 1; state.page = pages;
        if (!items.length) {
          if (pages === 1) throw new AppError(422, 'NO_ITEMS_FOUND', 'No products were found on this page with the configured selectors. Open a product listing page and re-check the selectors.');
          break;
        }
        let newThisPage = 0;
        for (const raw of items) {
          if (cancelRequested || processed() >= limit) break;
          state.discovered += 1;
          const n = normalizeScraped(raw, { skuFromUrlRegex: selectors?.listing?.skuFromUrlRegex, category: categoryName });
          if (n.error) { state.skipped += 1; addError({ item: String(raw.name || raw.url || '?').slice(0, 80), error: n.error }); continue; }
          if (seen.has(n.product.supplierSku)) { state.skipped += 1; continue; } // same SKU twice in this run
          seen.add(n.product.supplierSku); newThisPage += 1;
          if (selectors?.detail?.enabled && n.product.supplierUrl) {
            try {
              const d = await source.readDetail(n.product.supplierUrl);
              const merged = normalizeScraped({ ...raw, ...stripEmpty(d) }, { skuFromUrlRegex: selectors?.listing?.skuFromUrlRegex, category: categoryName });
              if (merged.product) Object.assign(n.product, { ...merged.product, supplierSku: n.product.supplierSku });
            } catch (e) {
              if (e instanceof BlockedError) throw e;
              addError({ item: n.product.supplierSku, error: `detail page failed: ${e.message}` });
            }
          }
          try {
            const r = productRepo.upsert(n.product);
            state[r.status] += 1;
          } catch (e) { state.skipped += 1; addError({ item: n.product.supplierSku, error: `database: ${e.message}` }); }
          persist();
        }
        if (pages === 1 && processed() === 0 && state.skipped > 0) {
          throw new AppError(422, 'NO_VALID_ITEMS', `Found ${items.length} items but none could be read (${state.errors[0]?.error || 'unknown reason'}). Check the selectors.`);
        }
        if (cancelRequested || processed() >= limit) break;
        if (pages > 1 && newThisPage === 0) break; // a page with nothing new means we ran past the last page
        if (!(await source.goNext())) break;
      }
      state.status = cancelRequested ? 'cancelled' : 'completed';
      if (!cancelRequested && processed() >= limit) state.stopReason = 'LIMIT_REACHED';
    } catch (e) {
      if (e instanceof BlockedError) { state.status = 'blocked'; state.stopReason = e.reason; addError({ item: '-', error: e.message }); }
      else { state.status = 'failed'; state.stopReason = e.code || 'ERROR'; addError({ item: '-', error: e.message }); }
      logger?.warn('import stopped', { status: state.status, reason: state.stopReason, message: e.message });
    } finally {
      state.finishedAt = new Date().toISOString();
      persist();
      running = null;
    }
  }

  return {
    start({ categoryName, categoryUrl, limit }) {
      if (state.status === 'running') throw new ConflictError('IMPORT_RUNNING', 'An import is already running.');
      const n = Math.min(Math.max(1, limit), limitMax);
      cancelRequested = false;
      const jobId = importRepo.create({ categoryName, sourcePath: categoryUrl ? safePath(categoryUrl) : 'current page', limit: n });
      state = { ...idle(), status: 'running', jobId, limit: n, categoryName: categoryName ?? null, startedAt: new Date().toISOString() };
      running = run({ categoryName, categoryUrl, limit: n });
      return this.status();
    },
    cancel() {
      if (state.status !== 'running') throw new ConflictError('NOT_RUNNING', 'No import is running.');
      cancelRequested = true;
      return this.status();
    },
    /** Resolves when the current run (if any) has ended. Used by tests. */
    whenIdle: () => running || Promise.resolve(),
    status() {
      return { ...state, errors: [...state.errors], cancelRequested };
    },
  };
}

const stripEmpty = (o = {}) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)));
const safePath = (u) => { try { const x = new URL(u); return x.origin + x.pathname; } catch { return 'invalid'; } };
