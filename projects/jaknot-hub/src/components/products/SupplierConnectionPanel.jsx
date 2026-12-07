import { useState } from 'react';
import { Plug, RefreshCw, Rocket, X, AlertTriangle, CheckCircle2, Info, Clock } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import Button from '../common/Button';
import { useDataSource } from '../../hooks/useDataSource';
import { useSupplierConnection } from '../../hooks/useSupplierConnection';
import { useToast } from '../common/Toast';
import { formatRelative } from '../../utils/time';
import { classNames } from '../../utils/format';

const STATE_BADGE = {
  connected: { tone: 'success', label: 'Connected' },
  awaiting_login: { tone: 'warning', label: 'Waiting for login' },
  disconnected: { tone: 'neutral', label: 'Not connected' },
  error: { tone: 'error', label: 'Error' },
};
const JOB_BADGE = {
  running: { tone: 'info', label: 'Importing' },
  completed: { tone: 'success', label: 'Completed' },
  cancelled: { tone: 'neutral', label: 'Cancelled' },
  blocked: { tone: 'error', label: 'Stopped by supplier' },
  failed: { tone: 'error', label: 'Failed' },
};
const STOP_TEXT = {
  LIMIT_REACHED: 'Import limit reached.',
  HTTP_401: 'The supplier answered HTTP 401 (login required). The import stopped; log in again.',
  HTTP_403: 'The supplier answered HTTP 403 (access restricted). The import stopped and will not try to work around it.',
  HTTP_429: 'The supplier answered HTTP 429 (too many requests). The import stopped. Wait a while before trying again.',
  CHALLENGE: 'A CAPTCHA / security challenge appeared. The import stopped; the app never solves or bypasses it.',
  ROBOTS_DISALLOWED: 'The site\'s robots.txt disallows automated access to this page. The import stopped.',
  NO_ITEMS_FOUND: 'No products were found on the page. Open a product listing page in the browser window first.',
  NO_VALID_ITEMS: 'Products were found but none could be read. The site layout may have changed.',
  SERVER_RESTARTED: 'The server restarted during the import.',
};

function OfflineCard({ onRetry }) {
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Plug size={17} className="text-outline" />
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Supplier Connection</h2>
        </div>
        <Badge tone="demo">Backend offline</Badge>
      </div>
      <p className="text-body-sm text-on-surface-variant">
        The backend is not running, so this page shows demo data. To import real JakartaNotebook products, open a terminal in the <span className="font-currency-tabular">server</span> folder and run <span className="font-currency-tabular rounded bg-surface-container-low px-1">npm run dev</span>, then retry.
      </p>
      <div><Button size="sm" variant="secondary" icon={RefreshCw} onClick={onRetry}>Retry connection to backend</Button></div>
    </Card>
  );
}

function Counter({ label, value, tone }) {
  return (
    <div className="rounded-lg bg-surface-container-low p-2 text-center">
      <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">{label}</span>
      <span className={classNames('font-currency-tabular text-[16px] font-semibold', tone)}>{value}</span>
    </div>
  );
}

function LivePanel() {
  const { backend, connection: c, job, error, errorCode, errorDetails, busy, actions } = useSupplierConnection();
  const toast = useToast();
  const [name, setName] = useState('Elektronik');
  const [limit, setLimit] = useState('20');
  const [showErrors, setShowErrors] = useState(false);

  if (!c) return <Card className="p-4 text-body-sm text-on-surface-variant">Checking the supplier connection...</Card>;

  const limitNum = Number(limit);
  const limitOk = Number.isInteger(limitNum) && limitNum >= 1 && limitNum <= 100;
  const running = job?.status === 'running';
  const badge = STATE_BADGE[c.state] || STATE_BADGE.disconnected;
  const processed = job ? job.created + job.updated + job.unchanged : 0;
  const pct = job?.limit ? Math.min(100, Math.round((processed / job.limit) * 100)) : 0;
  const hasJob = job && job.status && job.status !== 'idle';
  const loginText = c.state !== 'connected' ? 'Not confirmed' : c.loginVerifiedBy === 'selector' ? 'Verified automatically' : 'Confirmed by you';

  const start = async () => {
    const r = await actions.startImport({ categoryName: name.trim() || 'Elektronik', limit: limitNum });
    if (r.ok) toast.show({ tone: 'info', title: 'Import started', body: `Up to ${limitNum} products from the page open in the supplier window.` });
  };

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Plug size={17} className="text-primary" />
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Supplier Connection</h2>
        </div>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-surface-container-low p-2">
          <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">Login status</span>
          <span className="text-body-sm font-semibold">{loginText}</span>
        </div>
        <div className="rounded-lg bg-surface-container-low p-2">
          <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">Imported products</span>
          <span data-testid="imported-count" className="font-currency-tabular text-[16px] font-semibold">{c.productCount}</span>
        </div>
        <div className="rounded-lg bg-surface-container-low p-2">
          <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">Last synchronization</span>
          <span data-testid="last-sync" className="flex items-center gap-1 text-body-sm font-semibold" title={c.lastSyncedAt ? new Date(c.lastSyncedAt).toLocaleString('id-ID') : undefined}>
            <Clock size={12} className="text-outline" />
            {c.lastSyncedAt ? formatRelative(new Date(c.lastSyncedAt).getTime()) : 'Never'}
          </span>
        </div>
      </div>

      {backend === 'offline' && <p className="flex items-center gap-1.5 rounded-lg bg-error-container/40 p-2 text-body-sm text-on-error-container"><AlertTriangle size={14} /> Lost connection to the backend. Check that "npm run dev" is still running in the server folder.</p>}
      {!c.supplierConfigured && <p className="rounded-lg bg-amber-50 p-2 text-body-sm text-amber-800">Set <span className="font-currency-tabular">SUPPLIER_BASE_URL</span> in <span className="font-currency-tabular">server/.env</span> and restart the server.</p>}
      {c.supplierConfigured && !c.selectorsConfigured && <p className="rounded-lg bg-amber-50 p-2 text-body-sm text-amber-800">Selectors are incomplete: {c.missingSelectors.join(', ')}</p>}
      {error && (
        <div role="alert" className="flex items-start justify-between gap-2 rounded-lg bg-error-container/40 p-2 text-body-sm text-on-error-container">
          <span>{error}{errorCode === 'SELECTORS_NOT_CONFIGURED' && errorDetails?.missing ? ` (${errorDetails.missing.join(', ')})` : ''}</span>
          <button type="button" aria-label="Dismiss error" onClick={actions.clearError}><X size={14} /></button>
        </div>
      )}

      {c.state === 'disconnected' && (
        <div className="flex flex-col gap-2">
          <p className="flex items-start gap-1.5 text-body-sm text-on-surface-variant"><Info size={14} className="mt-0.5 shrink-0" /> A Chromium window opens on the supplier site. You log in yourself: the app never sees your password.</p>
          <div><Button icon={Plug} loading={busy === 'connect'} disabled={!c.supplierConfigured} onClick={actions.connect}>Connect Supplier</Button></div>
        </div>
      )}

      {c.state === 'awaiting_login' && (
        <div className="flex flex-col gap-2">
          <p className="text-body-sm text-on-surface-variant">{c.message || 'Log in to JakartaNotebook in the browser window, then confirm here.'}</p>
          <div className="flex flex-wrap gap-2">
            <Button icon={CheckCircle2} loading={busy === 'confirm'} onClick={actions.confirmLogin}>I have logged in</Button>
            <Button variant="secondary" loading={busy === 'disconnect'} onClick={actions.disconnect}>Close browser</Button>
          </div>
        </div>
      )}

      {c.state === 'connected' && !running && (
        <div className="flex flex-col gap-2">
          <p className="flex items-start gap-1.5 text-body-sm text-on-surface-variant"><Info size={14} className="mt-0.5 shrink-0" /> Open the product category you want in the supplier browser window, wait for the products to load, then start the import.</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1">
              <span className="font-label-sm text-[10px] uppercase text-on-surface-variant">Category label</span>
              <input aria-label="Category label" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className="h-9 w-44 rounded-lg border border-outline-variant bg-white px-2.5 text-body-sm outline-none focus:border-primary-container" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label-sm text-[10px] uppercase text-on-surface-variant">Max products (1-100)</span>
              <input aria-label="Max products" type="number" min={1} max={100} value={limit} onChange={(e) => setLimit(e.target.value)} className={classNames('h-9 w-28 rounded-lg border bg-white px-2.5 font-currency-tabular text-body-sm outline-none focus:border-primary-container', limitOk ? 'border-outline-variant' : 'border-error')} />
            </label>
            <Button icon={Rocket} disabled={!limitOk || !c.selectorsConfigured} loading={busy === 'import'} onClick={start}>Start Import</Button>
            <Button variant="secondary" loading={busy === 'disconnect'} onClick={actions.disconnect}>Disconnect</Button>
          </div>
          {!limitOk && <p className="font-label-sm text-[11px] text-error">Enter a whole number from 1 to 100.</p>}
        </div>
      )}

      {hasJob && (
        <div className="flex flex-col gap-2 rounded-lg border border-outline-variant/40 p-3" aria-label="Import progress">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge tone={(JOB_BADGE[job.status] || JOB_BADGE.failed).tone}>{(JOB_BADGE[job.status] || { label: job.status }).label}</Badge>
              <span className="font-label-sm text-[11px] text-on-surface-variant">{job.categoryName || ''}</span>
            </div>
            {running && <Button size="sm" variant="dangerSoft" icon={X} loading={busy === 'cancel' || job.cancelRequested} onClick={actions.cancelImport}>Cancel Import</Button>}
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-container" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className={classNames('h-full rounded-full transition-all', job.status === 'blocked' || job.status === 'failed' ? 'bg-error' : 'bg-primary-container')} style={{ width: `${pct}%` }} />
          </div>
          <p data-testid="progress-text" className="font-label-sm text-[11px] text-on-surface-variant">{processed} of {job.limit} products processed ({pct}%)</p>
          <div className="grid grid-cols-5 gap-2">
            <Counter label="New" value={job.created} tone="text-tertiary" />
            <Counter label="Updated" value={job.updated} tone="text-primary" />
            <Counter label="Unchanged" value={job.unchanged} />
            <Counter label="Skipped" value={job.skipped} tone={job.skipped ? 'text-amber-700' : undefined} />
            <Counter label="Page" value={job.page || '-'} />
          </div>
          {!running && job.stopReason && <p className={classNames('text-body-sm', job.status === 'completed' ? 'text-on-surface-variant' : 'text-error')}>{STOP_TEXT[job.stopReason] || job.stopReason}</p>}
          {job.errors?.length > 0 && (
            <div>
              <button type="button" onClick={() => setShowErrors((v) => !v)} className="font-label-sm text-[11px] font-semibold text-primary">
                {showErrors ? 'Hide' : 'Show'} {job.errors.length} message{job.errors.length > 1 ? 's' : ''}
              </button>
              {showErrors && (
                <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto">
                  {job.errors.slice(0, 20).map((e, i) => (
                    <li key={i} className="rounded bg-surface-container-low px-2 py-1 text-[12px]"><span className="font-currency-tabular text-on-surface-variant">{e.item}</span>: {e.error}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

/** Backend not running -> explains how to start it. Backend running -> full connection + import controls. */
export default function SupplierConnectionPanel() {
  const ds = useDataSource();
  if (ds.mode === 'checking') return null;
  if (ds.isDemo) return <OfflineCard onRetry={ds.recheck} />;
  return <LivePanel />;
}
