import { AppError, ConflictError } from '../lib/errors.js';
import { missingSelectors } from './selectors.js';

/** Owns the browser session lifecycle. It never reads, stores or returns cookies or tokens. */
export function createConnectorManager({ config, getSelectors, productRepo, createSource, logger }) {
  let source = null;
  let state = 'disconnected'; // disconnected | awaiting_login | connected | error
  let loginVerifiedBy = null; // 'selector' | 'user-confirmed'
  let lastError = null;

  const reset = () => { source = null; state = 'disconnected'; loginVerifiedBy = null; };

  return {
    async connect({ confirmLoggedIn = false } = {}) {
      if (!config.supplier.baseUrl) throw new AppError(503, 'SUPPLIER_NOT_CONFIGURED', 'Set SUPPLIER_BASE_URL in server/.env first.');
      lastError = null;
      if (!source) {
        try {
          source = createSource({ onClose: () => { logger?.info('browser window closed'); reset(); } });
          await source.launch();
          await source.openBase();
          state = 'awaiting_login';
          logger?.info('supplier browser opened, waiting for manual login');
        } catch (e) {
          try { await source?.close(); } catch { /* ignore */ }
          reset(); state = 'error'; lastError = e.message;
          throw e;
        }
      }
      if (confirmLoggedIn) {
        const detected = await source.isLoggedIn();
        if (detected === false) throw new ConflictError('LOGIN_NOT_DETECTED', 'The page still looks logged out. Finish logging in inside the browser window, then confirm again.');
        state = 'connected';
        loginVerifiedBy = detected === true ? 'selector' : 'user-confirmed';
      }
      return this.status();
    },

    getSource() {
      if (!source || state !== 'connected') throw new ConflictError('NOT_CONNECTED', 'Connect to the supplier and confirm login first.');
      return source;
    },

    async disconnect() { const s = source; reset(); try { await s?.close(); } catch { /* ignore */ } return this.status(); },

    status() {
      const cfg = getSelectors();
      const missing = missingSelectors(cfg);
      return {
        state,
        browserOpen: !!source?.isOpen,
        loginVerifiedBy,
        loginDetection: cfg?.login?.loggedInSelector || cfg?.login?.loggedOutSelector ? 'selector' : 'manual',
        supplierConfigured: !!config.supplier.baseUrl,
        supplierOrigin: config.supplier.origin,
        selectorsConfigured: missing.length === 0,
        missingSelectors: missing,
        productCount: productRepo.count(),
        lastSyncedAt: productRepo.lastSyncedAt(),
        error: lastError,
        message: state === 'awaiting_login' ? 'A browser window is open. Log in to JakartaNotebook there yourself, then press "I have logged in".' : null,
      };
    },
  };
}
