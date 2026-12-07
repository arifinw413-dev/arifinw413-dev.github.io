import StatusPip from '../common/StatusPip';
import { useSyncStatus } from '../../hooks/useSyncStatus';
import { useSupplierConnection } from '../../hooks/useSupplierConnection';
import { useDataSource } from '../../hooks/useDataSource';

const TEXT = { ok: 'text-tertiary', demo: 'text-amber-700', warning: 'text-amber-700', error: 'text-error', off: 'text-outline' };

function Pill({ label, state, text, detail, title }) {
  return (
    <div className="flex shrink-0 items-center gap-1.5 rounded bg-surface-container-low px-2 py-0.5" title={title || `${label}: ${text}`}>
      <StatusPip state={state} pulse={state === 'demo' || state === 'warning'} />
      <span className="font-label-sm text-label-sm uppercase text-on-surface-variant">{label}:</span>
      <span className={`font-label-sm text-label-sm font-semibold uppercase ${TEXT[state]}`}>{text}</span>
      {detail && <span className="font-currency-tabular text-[10px] text-outline">{detail}</span>}
    </div>
  );
}

function DemoIndicators({ className }) {
  const { supplier, shopee } = useSyncStatus();
  return (
    <div className={className}>
      <Pill label="JKTNotebook" state={supplier.state} text="Demo" detail={supplier.syncedAgo} title="JKTNotebook: DEMO, mock data (backend not running)" />
      <Pill label="Shopee" state={shopee.state} text="Demo" detail={shopee.syncedAgo} title="Shopee: DEMO, not connected" />
    </div>
  );
}

const SUPPLIER = {
  connected: ['ok', 'Connected'],
  awaiting_login: ['warning', 'Waiting login'],
  disconnected: ['off', 'Not connected'],
  error: ['error', 'Error'],
};

function LiveIndicators({ className }) {
  const { backend, connection } = useSupplierConnection();
  const [state, text] = backend === 'offline' ? ['error', 'Backend offline'] : SUPPLIER[connection?.state] || ['off', '...'];
  return (
    <div className={className}>
      <Pill label="JKTNotebook" state={state} text={text} />
      <Pill label="Shopee" state="off" text="Not connected" title="Shopee: not connected (use Excel mass upload for now)" />
    </div>
  );
}

/** Supplier + Shopee connection indicators. Live mode shows the backend's real supplier session. */
export default function ConnectionIndicators({ className }) {
  const { isLive } = useDataSource();
  return isLive ? <LiveIndicators className={className} /> : <DemoIndicators className={className} />;
}
