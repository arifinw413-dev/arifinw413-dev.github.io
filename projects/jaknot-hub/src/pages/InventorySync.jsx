import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Copy, RefreshCw, CheckCircle2, Clock } from 'lucide-react';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Skeleton from '../components/common/Skeleton';
import DemoBanner from '../components/common/DemoBanner';
import ProductThumb from '../components/common/ProductThumb';
import { Stat, Change, marginText } from '../components/products/MyProductRow';
import { useExportedProducts } from '../hooks/useExportedProducts';
import { useReviewed } from '../hooks/useReviewed';
import { useToast } from '../components/common/Toast';
import { copyText } from '../utils/clipboard';
import { formatRelative } from '../utils/time';
import { formatRupiah } from '../utils/format';
import { summarize, priceUpdateText, sortAnalyzed, MARKETPLACE_LABEL } from '../utils/myProducts';

const SECTIONS = [
  { action: 'pause', title: 'Pause: supplier is out of stock', hint: 'Customers could order something you cannot get. Pause or deactivate these on the marketplace.', tone: 'error' },
  { action: 'raise_price', title: 'Raise price: supplier cost went up', hint: 'Your margin shrank. Update the price on the marketplace (suggested price uses your markup rules).', tone: 'warning' },
  { action: 'cost_dropped', title: 'Cost dropped', hint: 'Optional: lower the price to sell more, or keep the extra margin.', tone: 'info' },
];

function ChangeCard({ a, handled, onHandled, onUndo }) {
  const p = a.product;
  return (
    <Card as="article" className={handled ? 'opacity-70' : ''}>
      <div className="flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center lg:gap-5">
        <div className="flex min-w-0 items-start gap-3 lg:flex-1">
          <ProductThumb kind={p.kind} size={48} src={p.images?.[0]} tag={false} outOfStock={a.outOfStock} />
          <div className="min-w-0">
            <span className="font-label-sm text-[11px] text-on-surface-variant">{p.sku}</span>
            <Link to={`/catalog/${p.sku}`} className="line-clamp-2 font-title-sm text-title-sm font-semibold hover:text-primary">{p.name}</Link>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[30rem]">
          <Stat label="Supplier cost"><Change from={a.exportedCost} to={p.supplierPrice} goodWhenLower /></Stat>
          <Stat label="Price in file">{formatRupiah(a.exportedPrice, { compact: true })}</Stat>
          <Stat label="Margin (est.)" tone={a.sellingAtLoss ? 'text-error' : a.thinMargin ? 'text-amber-700' : undefined}>{marginText(a.marginThen)} → {marginText(a.marginNow)}</Stat>
          <Stat label="Suggested price" tone={a.outOfStock ? 'text-outline' : 'text-primary'}>{a.outOfStock ? 'n/a' : formatRupiah(a.suggestedPrice, { compact: true })}</Stat>
        </div>
        <div className="flex lg:w-36 lg:justify-end">
          {handled ? <Button size="sm" variant="secondary" onClick={() => onUndo(p)}>Undo</Button> : <Button size="sm" icon={CheckCircle2} onClick={() => onHandled(p)}>Mark handled</Button>}
        </div>
      </div>
      {a.sellingAtLoss && !handled && <p className="border-t border-outline-variant/30 px-3.5 py-2 font-label-sm text-[11px] font-semibold text-error">At the price in the file you lose money on every sale.</p>}
    </Card>
  );
}

export default function InventorySync() {
  const { isLive, mode, loading, analyzed, lastSyncedAt } = useExportedProducts();
  const { isHandled, markHandled, undo } = useReviewed();
  const toast = useToast();

  const changed = useMemo(() => sortAnalyzed(analyzed.filter((a) => a.action), 'attention'), [analyzed]);
  const open = changed.filter((a) => !isHandled(a.product));
  const done = changed.filter((a) => isHandled(a.product));
  const sum = summarize(open);

  const copyList = async () => {
    const ok = await copyText(priceUpdateText(open));
    toast.show({ tone: ok ? 'success' : 'error', title: ok ? `Copied ${open.length} product${open.length === 1 ? '' : 's'}` : 'Copy failed', body: ok ? 'Paste into a spreadsheet: SKU, product, cost then/now, price, suggested price, action.' : 'Select the text manually instead.' });
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="font-headline-lg-mobile text-headline-lg-mobile tracking-tight text-on-surface md:font-headline-lg md:text-headline-lg">Inventory Sync</h2>
        <p className="font-body-sm text-body-sm text-on-surface-variant">What changed at JakartaNotebook since you exported products to {MARKETPLACE_LABEL}.</p>
      </div>

      {mode === 'demo' && <DemoBanner>The backend is not running, so there is no data to compare. Start it with "npm run dev" in the server folder.</DemoBanner>}

      {isLive && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
          <div className="flex items-center gap-2 text-body-sm">
            <Clock size={15} className="text-outline" />
            <span>Supplier data last refreshed <span data-testid="sync-time" className="font-semibold">{lastSyncedAt ? formatRelative(new Date(lastSyncedAt).getTime()) : 'never'}</span>.</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/catalog" className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant/70 bg-surface-container-lowest px-3 py-1.5 font-label-sm text-label-sm font-semibold hover:bg-surface-container-low"><RefreshCw size={14} /> Refresh from supplier</Link>
            <Button size="sm" icon={Copy} disabled={!open.length} onClick={copyList}>Copy to-do list</Button>
          </div>
        </Card>
      )}
      {isLive && <p className="font-label-sm text-[11px] text-on-surface-variant">Changes only show up after you import the same category again (Supplier Catalog → Start Import). Nothing is changed on the marketplace automatically: you update prices and listings there yourself.</p>}

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {[['To pause', sum.outOfStock, 'text-error'], ['Raise price', sum.costUp, 'text-amber-700'], ['Cost dropped', sum.costDown, 'text-tertiary'], ['Handled', done.length, 'text-on-surface']].map(([label, value, tone]) => (
          <Card key={label} className="p-3.5"><span className="block font-label-sm text-label-sm uppercase text-on-surface-variant">{label}</span><span className={`font-currency-tabular text-[24px] font-semibold leading-8 ${value ? tone : 'text-on-surface'}`}>{value}</span></Card>
        ))}
      </div>

      {loading && <Skeleton className="h-28" />}

      {!loading && isLive && analyzed.length === 0 && (
        <div className="rounded-lg border border-dashed border-outline-variant py-10 text-center text-body-sm text-on-surface-variant">Nothing exported yet. Export products from <Link to="/catalog" className="font-semibold text-primary">Supplier Catalog</Link> first; then this page tracks their supplier price and stock.</div>
      )}
      {!loading && isLive && analyzed.length > 0 && open.length === 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-tertiary-fixed-dim/60 bg-tertiary-fixed/30 px-4 py-3 text-body-sm text-on-tertiary-fixed-variant"><CheckCircle2 size={16} /> No open changes. Supplier prices and stock match your {analyzed.length} exported product{analyzed.length === 1 ? '' : 's'}.</div>
      )}

      {SECTIONS.map((s) => {
        const list = open.filter((a) => a.action === s.action);
        if (!list.length) return null;
        return (
          <section key={s.action} className="flex flex-col gap-2" aria-label={s.title}>
            <div className="flex items-center gap-2"><h3 className="font-headline-md text-headline-md font-semibold">{s.title}</h3><Badge tone={s.tone}>{list.length}</Badge></div>
            <p className="font-body-sm text-body-sm text-on-surface-variant">{s.hint}</p>
            {list.map((a) => <ChangeCard key={a.product.sku} a={a} onHandled={markHandled} onUndo={undo} />)}
          </section>
        );
      })}

      {done.length > 0 && (
        <details className="rounded-lg border border-outline-variant/40 bg-surface-container-lowest p-3">
          <summary className="cursor-pointer font-label-sm text-label-sm font-semibold">Handled ({done.length})</summary>
          <div className="mt-2 flex flex-col gap-2">{done.map((a) => <ChangeCard key={a.product.sku} a={a} handled onHandled={markHandled} onUndo={undo} />)}</div>
        </details>
      )}
    </div>
  );
}
