import { Link } from 'react-router-dom';
import { Loader2, RefreshCw } from 'lucide-react';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import { useAsync } from '../hooks/useAsync';
import { useDataSource } from '../hooks/useDataSource';
import { api } from '../services/apiClient';
import { classNames } from '../utils/format';

const TONES = {
  ok: 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant',
  warn: 'bg-amber-100 text-amber-700',
  off: 'bg-surface-container-low text-on-surface-variant',
  bad: 'bg-error-container text-on-error-container',
};

function Pill({ tone, children }) {
  return <span className={classNames('rounded px-2 py-0.5 font-label-sm text-[10px] font-bold uppercase', TONES[tone])}>{children}</span>;
}

function Item({ title, pill, children, action }) {
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">{title}</h3>
        {pill}
      </div>
      <div className="flex flex-col gap-1 text-body-sm text-on-surface-variant">{children}</div>
      {action && <div className="pt-1">{action}</div>}
    </Card>
  );
}

const supplierPill = (s) => {
  if (!s.configured) return <Pill tone="warn">Not set up</Pill>;
  const st = s.connection?.state;
  if (st === 'connected') return <Pill tone="ok">Connected</Pill>;
  if (st === 'awaiting_login') return <Pill tone="warn">Waiting for login</Pill>;
  if (st === 'error') return <Pill tone="bad">Error</Pill>;
  return <Pill tone="off">Not connected</Pill>;
};

/** One read-only overview of everything the app depends on. Nothing here changes any data. */
export default function Integrations() {
  const ds = useDataSource();
  const live = ds.mode === 'live';
  const { data: d, loading, error, reload } = useAsync(() => (live ? api.integrations() : Promise.resolve(null)), [ds.mode, ds.version]);

  const header = (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="font-headline-lg-mobile text-headline-lg-mobile tracking-tight text-on-surface md:font-headline-lg md:text-headline-lg">Integrations</h2>
        <p className="font-body-sm text-body-sm text-on-surface-variant">What this app is connected to, and what still needs your attention.</p>
      </div>
      {live && <Button size="sm" variant="secondary" icon={RefreshCw} loading={loading} onClick={reload}>Check again</Button>}
    </div>
  );

  if (!live) {
    return (
      <div className="flex flex-col gap-5">{header}
        <Card className="p-4 text-body-sm text-on-surface-variant">
          {ds.mode === 'checking' ? <span className="flex items-center gap-2"><Loader2 size={15} className="animate-spin" /> Checking the backend...</span> : 'The backend is not running, so nothing can be checked. Start it with "npm run dev" inside the server folder, then reload this page.'}
        </Card>
      </div>
    );
  }
  if (error) return <div className="flex flex-col gap-5">{header}<Card className="p-4 text-body-sm text-error">Could not read the status: {error.message}</Card></div>;
  if (!d) return <div className="flex flex-col gap-5">{header}<p className="flex items-center gap-2 text-body-sm text-on-surface-variant"><Loader2 size={15} className="animate-spin" /> Loading...</p></div>;

  const sp = d.shopee;
  const spReady = sp.template && sp.channelsTotal > 0 && sp.channelsChosen === sp.channelsTotal;
  const ai = d.ai || {};
  const aiOk = ai.ok === true || ai.status === 'ready' || ai.available === true;

  return (
    <div className="flex flex-col gap-5">
      {header}
      <div className="grid gap-3 md:grid-cols-2">
        <Item title="Database" pill={<Pill tone={d.database.ok ? 'ok' : 'bad'}>{d.database.ok ? 'OK' : 'Problem'}</Pill>}>
          <p>{d.database.products} product{d.database.products === 1 ? '' : 's'} stored on this computer.</p>
        </Item>

        <Item title="Supplier: JakartaNotebook" pill={supplierPill(d.supplier)}
          action={<Link to="/catalog" className="font-label-sm text-[12px] font-semibold text-primary hover:underline">Open Supplier Catalog</Link>}>
          <p>{d.supplier.configured ? 'Products are read through a browser window where you log in yourself.' : 'SUPPLIER_BASE_URL is empty in server/.env, so importing is not possible yet.'}</p>
          {d.supplier.latestJob && <p>Last import: {d.supplier.latestJob.status}{d.supplier.latestJob.finishedAt ? `, ${new Date(d.supplier.latestJob.finishedAt).toLocaleString('en-GB')}` : ''}.</p>}
        </Item>

        <Item title="TikTok Shop" pill={<Pill tone={d.tiktok.templates.length ? 'ok' : 'warn'}>{d.tiktok.templates.length ? 'Templates loaded' : 'No templates'}</Pill>}>
          <p>{d.tiktok.templates.length ? `${d.tiktok.templates.length} template file${d.tiktok.templates.length > 1 ? 's' : ''}, ${d.tiktok.categoryCount} categories: ${d.tiktok.templates.map((t) => t.name).join(', ')}.` : 'Put the Bothplatforms_*_template.xlsx files from Seller Center into server/templates.'}</p>
          <p className="flex items-center gap-1.5"><Pill tone="off">API not connected</Pill> You upload the exported file yourself in Seller Center.</p>
        </Item>

        <Item title="Shopee" pill={<Pill tone={!sp.template ? 'warn' : spReady ? 'ok' : 'warn'}>{!sp.template ? 'No template' : spReady ? 'Ready' : 'Needs settings'}</Pill>}
          action={sp.template && !spReady ? <Link to="/settings" className="font-label-sm text-[12px] font-semibold text-primary hover:underline">Choose the shipping channels in Settings</Link> : null}>
          <p>{sp.template ? `${sp.template}: ${sp.categoryCount} categories.` : 'Put Shopee_mass_upload_*_template.xlsx from Seller Centre into server/templates.'}</p>
          {sp.template && <p>Shipping channels chosen: {sp.channelsChosen} of {sp.channelsTotal}{spReady ? '' : ' (an export is refused until all are set)'}.</p>}
          <p className="flex items-center gap-1.5"><Pill tone="off">API not connected</Pill> You upload the exported file yourself in Seller Centre.</p>
        </Item>

        <Item title="Pricing rules" pill={<Pill tone={d.rules.total ? 'ok' : 'off'}>{d.rules.total ? `${d.rules.enabled} on` : 'None'}</Pill>}
          action={<Link to="/pricing" className="font-label-sm text-[12px] font-semibold text-primary hover:underline">Open Pricing Rules</Link>}>
          <p>{d.rules.total ? `${d.rules.total} rule${d.rules.total > 1 ? 's' : ''}, ${d.rules.enabled} turned on.` : 'No exceptions: every product uses the default markup and fee from Settings.'}</p>
        </Item>

        <Item title="AI Assistant (Ollama)" pill={<Pill tone={aiOk ? 'ok' : 'warn'}>{aiOk ? 'Ready' : 'Not ready'}</Pill>}
          action={<Link to="/ai-assistant" className="font-label-sm text-[12px] font-semibold text-primary hover:underline">Open AI Assistant</Link>}>
          <p>{ai.model ? `Model: ${ai.model}.` : 'Runs on this computer through Ollama.'}{ai.message ? ` ${ai.message}` : ''}</p>
          {!aiOk && <p>Start Ollama and install the model (see docs/ai-assistant.md), then press Check again.</p>}
        </Item>
      </div>

      <Card className="p-4 text-body-sm text-on-surface-variant">
        <h3 className="mb-1 font-title-sm text-title-sm font-semibold text-on-surface">About the marketplace connections</h3>
        <p>Neither TikTok Shop nor Shopee is connected through its official API. Products leave this app as mass-upload files that you upload yourself, and you confirm with &quot;Mark live&quot; once a product is on sale. That is deliberate: it needs no developer registration and no login to be stored here.</p>
      </Card>
    </div>
  );
}
