import { useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, Pencil, Trash2, Plus, Loader2, AlertTriangle } from 'lucide-react';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import { useToast } from '../components/common/Toast';
import { useRules } from '../hooks/useRules';
import { useSettings } from '../hooks/useSettings';
import { useDataSource } from '../hooks/useDataSource';
import { useAsync } from '../hooks/useAsync';
import { supplierService } from '../services';
import { api } from '../services/apiClient';
import { calculatePricing, LISTING_PRICE_STEP } from '../utils/pricing';
import { resolvePricingInput } from '../utils/pricingRules';
import { classNames, formatRupiah } from '../utils/format';

const INPUT = 'h-9 w-full min-w-0 rounded-lg border border-outline-variant bg-white px-2.5 text-[13px] outline-none focus:border-primary-container';
const MP_LABEL = { all: 'TikTok + Shopee', tiktok: 'TikTok Shop', shopee: 'Shopee' };
const EMPTY = { name: '', marketplace: 'all', brand: '', keyword: '', minCost: '', maxCost: '', markupPct: '28', feePct: '', enabled: true };

function Field({ label, hint, children }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="font-label-sm text-[10px] uppercase text-on-surface-variant">{label}</span>
      {children}
      {hint && <span className="font-label-sm text-[11px] text-outline">{hint}</span>}
    </label>
  );
}

const toForm = (r) => ({ name: r.name, marketplace: r.marketplace, brand: r.match.brand || '', keyword: r.match.keyword || '', minCost: r.match.minCost ?? '', maxCost: r.match.maxCost ?? '', markupPct: String(r.markupPct), feePct: r.marketplaceFeePct ?? '', enabled: r.enabled });
const toBody = (f) => ({
  name: f.name, marketplace: f.marketplace,
  match: { brand: f.brand || null, keyword: f.keyword || null, minCost: f.minCost === '' ? null : Number(f.minCost), maxCost: f.maxCost === '' ? null : Number(f.maxCost) },
  markupPct: Number(f.markupPct), marketplaceFeePct: f.feePct === '' ? null : Number(f.feePct), enabled: f.enabled,
});
const ruleToBody = (r) => ({ name: r.name, marketplace: r.marketplace, match: r.match, markupPct: r.markupPct, marketplaceFeePct: r.marketplaceFeePct, enabled: r.enabled });

function conditions(m) {
  const parts = [];
  if (m.brand) parts.push(`brand ${m.brand}`);
  if (m.keyword) parts.push(`name has "${m.keyword}"`);
  if (m.minCost !== null && m.maxCost !== null) parts.push(`cost ${formatRupiah(m.minCost)} - ${formatRupiah(m.maxCost)}`);
  else if (m.minCost !== null) parts.push(`cost from ${formatRupiah(m.minCost)}`);
  else if (m.maxCost !== null) parts.push(`cost up to ${formatRupiah(m.maxCost)}`);
  return parts.join(' · ');
}

/** What a product would sell for on each marketplace, and which rule (if any) decided it. */
function Preview({ products, rules, settings }) {
  const [sku, setSku] = useState('');
  const product = products.find((p) => p.sku === sku);
  const rows = product && settings ? ['tiktok', 'shopee'].map((mp) => {
    const base = { packingFee: settings.pricing.packingFee, markupPct: settings.pricing[mp].markupPct, marketplaceFeePct: settings.pricing[mp].marketplaceFeePct };
    const eff = resolvePricingInput(base, rules, product, mp);
    const r = calculatePricing({ supplierPrice: product.supplierPrice, packingFee: eff.packingFee, markupPct: eff.markupPct, marketplaceFeePct: eff.marketplaceFeePct, additionalCosts: 0, roundUpTo: LISTING_PRICE_STEP });
    return { mp, eff, r };
  }) : [];
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div>
        <h3 className="font-headline-md text-headline-md font-semibold text-on-surface">Try it on a product</h3>
        <p className="font-body-sm text-body-sm text-on-surface-variant">Pick a product to see which rule applies and the price it gets on each marketplace.</p>
      </div>
      <select aria-label="Product to preview" className={INPUT} value={sku} onChange={(e) => setSku(e.target.value)}>
        <option value="">Choose a product...</option>
        {[...products].sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.sku} value={p.sku}>{p.name} ({p.sku})</option>)}
      </select>
      {product && (
        <div className="grid gap-2 md:grid-cols-2">
          {rows.map(({ mp, eff, r }) => (
            <div key={mp} className="rounded-lg border border-outline-variant/60 p-3">
              <p className="font-label-sm text-[12px] font-semibold text-on-surface">{MP_LABEL[mp]}</p>
              <p className="font-label-sm text-[11px] text-outline">{eff.rule ? `Rule: ${eff.rule.name}` : 'No rule matches: Settings default'} · markup {eff.markupPct}% · fee {eff.marketplaceFeePct}%</p>
              <p className="mt-1 font-currency-tabular text-[20px] font-semibold text-primary">{formatRupiah(r.sellingPrice)}</p>
              <p className="font-label-sm text-[11px] text-on-surface-variant">cost {formatRupiah(product.supplierPrice)} · profit about {formatRupiah(r.netProfit)}</p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function PricingRules() {
  const toast = useToast();
  const ds = useDataSource();
  const { rules, loading, error, isLive, reload, setRules } = useRules();
  const { settings } = useSettings();
  const { data: products } = useAsync(() => (ds.mode === 'live' ? supplierService.getCatalog() : Promise.resolve([])), [ds.mode, ds.version]);
  const brands = useMemo(() => [...new Set((products || []).map((p) => p.brand).filter(Boolean))].sort(), [products]);

  const [editing, setEditing] = useState(null); // null | 'new' | rule id
  const [form, setForm] = useState(EMPTY);
  const [problems, setProblems] = useState([]);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const open = (rule) => { setProblems([]); setForm(rule ? toForm(rule) : EMPTY); setEditing(rule ? rule.id : 'new'); };
  const close = () => setEditing(null);

  const run = async (fn, okMessage) => {
    setBusy(true);
    setProblems([]);
    try { await fn(); await reload(); if (okMessage) toast.show({ tone: 'success', title: okMessage }); return true; }
    catch (e) { setProblems(Array.isArray(e.details) ? e.details : [{ message: e.message }]); return false; }
    finally { setBusy(false); }
  };

  const save = async () => {
    const ok = await run(() => (editing === 'new' ? api.rules.create(toBody(form)) : api.rules.update(editing, toBody(form))), editing === 'new' ? 'Rule added' : 'Rule saved');
    if (ok) close();
  };
  const toggle = (r) => run(() => api.rules.update(r.id, { ...ruleToBody(r), enabled: !r.enabled }));
  const remove = (r) => { if (window.confirm(`Delete the rule "${r.name}"?`)) run(() => api.rules.remove(r.id), 'Rule deleted'); };
  const move = async (r, direction) => {
    try { const res = await api.rules.move(r.id, direction); setRules(res.rules); }
    catch (e) { toast.show({ tone: 'error', title: 'Could not move the rule', body: e.message }); }
  };

  const header = (
    <div>
      <h2 className="font-headline-lg-mobile text-headline-lg-mobile tracking-tight text-on-surface md:font-headline-lg md:text-headline-lg">Pricing Rules</h2>
      <p className="font-body-sm text-body-sm text-on-surface-variant">Exceptions to the default markup and fee: for one brand, a kind of product or a cost range. Everything else uses the values in Settings.</p>
    </div>
  );

  if (!isLive) {
    return (
      <div className="flex flex-col gap-5">{header}
        <Card className="p-4 text-body-sm text-on-surface-variant">
          {loading ? <span className="flex items-center gap-2"><Loader2 size={15} className="animate-spin" /> Checking the backend...</span> : 'Rules are stored by the backend, which is not running. Start it with "npm run dev" inside the server folder, then reload this page.'}
        </Card>
      </div>
    );
  }
  if (error) return <div className="flex flex-col gap-5">{header}<Card className="p-4 text-body-sm text-error">Could not load the rules: {error.message}</Card></div>;

  return (
    <div className="flex flex-col gap-5">
      {header}

      <Card className="flex flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Rules are checked from the top. The <strong>first one that matches</strong> decides the price of a product, so put the most specific rule first. A markup must stay between 25% and 30%.
          </p>
          <Button size="sm" icon={Plus} onClick={() => open(null)} disabled={editing !== null}>Add rule</Button>
        </div>

        {editing !== null && (
          <div className="flex flex-col gap-3 rounded-lg border border-primary-container/50 bg-primary-fixed/10 p-3">
            <p className="font-label-sm text-[12px] font-semibold text-on-surface">{editing === 'new' ? 'New rule' : 'Edit rule'}</p>
            <div className="grid gap-3 md:grid-cols-3">
              <Field label="Name"><input className={INPUT} value={form.name} placeholder="e.g. Baseus brand" onChange={(e) => set('name', e.target.value)} /></Field>
              <Field label="Applies to">
                <select className={INPUT} value={form.marketplace} onChange={(e) => set('marketplace', e.target.value)}>
                  {Object.entries(MP_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
              <Field label="Markup % (25-30)"><input type="number" step="0.5" className={INPUT} value={form.markupPct} onChange={(e) => set('markupPct', e.target.value)} /></Field>
              <Field label="Brand" hint="Leave empty for any brand.">
                <input className={INPUT} list="rule-brands" value={form.brand} onChange={(e) => set('brand', e.target.value)} />
                <datalist id="rule-brands">{brands.map((b) => <option key={b} value={b} />)}</datalist>
              </Field>
              <Field label="Word in the name" hint='e.g. "hub" or "mouse".'><input className={INPUT} value={form.keyword} onChange={(e) => set('keyword', e.target.value)} /></Field>
              <Field label="Marketplace fee % (optional)" hint="Only if this product has a different fee."><input type="number" step="0.1" className={INPUT} value={form.feePct} onChange={(e) => set('feePct', e.target.value)} /></Field>
              <Field label="Supplier cost from (Rp)"><input type="number" min="0" className={INPUT} value={form.minCost} onChange={(e) => set('minCost', e.target.value)} /></Field>
              <Field label="Supplier cost up to (Rp)"><input type="number" min="0" className={INPUT} value={form.maxCost} onChange={(e) => set('maxCost', e.target.value)} /></Field>
              <label className="flex items-end gap-2 pb-2 text-[13px] text-on-surface"><input type="checkbox" checked={form.enabled} onChange={(e) => set('enabled', e.target.checked)} /> Rule is on</label>
            </div>
            {problems.length > 0 && (
              <div role="alert" className="rounded-lg border border-error/40 bg-error-container/40 p-2.5 text-[12px] text-on-error-container">
                <p className="mb-0.5 flex items-center gap-1.5 font-semibold"><AlertTriangle size={13} /> Fix these first</p>
                <ul className="list-disc pl-5">{problems.map((p, i) => <li key={i}>{p.field ? `${p.field}: ` : ''}{p.message}</li>)}</ul>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="secondary" onClick={close} disabled={busy}>Cancel</Button>
              <Button size="sm" loading={busy} onClick={save}>{editing === 'new' ? 'Add rule' : 'Save rule'}</Button>
            </div>
          </div>
        )}

        {loading && <p className="flex items-center gap-2 text-body-sm text-on-surface-variant"><Loader2 size={15} className="animate-spin" /> Loading...</p>}
        {!loading && rules.length === 0 && editing === null && (
          <p className="rounded-lg border border-dashed border-outline-variant py-8 text-center text-body-sm text-on-surface-variant">No rules yet. Every product uses the default markup and fee from Settings.</p>
        )}

        <ol className="flex flex-col gap-2">
          {rules.map((r, i) => (
            <li key={r.id} className={classNames('flex flex-wrap items-center gap-3 rounded-lg border border-outline-variant/60 p-3', !r.enabled && 'opacity-60')}>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-container-low font-label-sm text-[11px] font-bold text-on-surface-variant">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-label-sm text-[13px] font-semibold text-on-surface">
                  {r.name}
                  <span className="rounded bg-surface-container-low px-1.5 py-0.5 text-[10px] font-semibold text-on-surface-variant">{MP_LABEL[r.marketplace]}</span>
                  {!r.enabled && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">Off</span>}
                </p>
                <p className="truncate font-label-sm text-[11px] text-outline">{conditions(r.match)}</p>
              </div>
              <p className="font-currency-tabular text-[13px] font-semibold text-primary">{r.markupPct}%{r.marketplaceFeePct !== null ? ` · fee ${r.marketplaceFeePct}%` : ''}</p>
              <div className="flex items-center gap-1">
                <button type="button" aria-label={`Move ${r.name} up`} disabled={i === 0 || busy} onClick={() => move(r, 'up')} className="rounded p-1.5 text-on-surface-variant hover:bg-surface-container-low disabled:opacity-30"><ArrowUp size={15} /></button>
                <button type="button" aria-label={`Move ${r.name} down`} disabled={i === rules.length - 1 || busy} onClick={() => move(r, 'down')} className="rounded p-1.5 text-on-surface-variant hover:bg-surface-container-low disabled:opacity-30"><ArrowDown size={15} /></button>
                <button type="button" onClick={() => toggle(r)} disabled={busy} className="rounded px-2 py-1 font-label-sm text-[11px] font-semibold text-primary hover:bg-surface-container-low">{r.enabled ? 'Turn off' : 'Turn on'}</button>
                <button type="button" aria-label={`Edit ${r.name}`} onClick={() => open(r)} disabled={editing !== null} className="rounded p-1.5 text-on-surface-variant hover:bg-surface-container-low disabled:opacity-30"><Pencil size={15} /></button>
                <button type="button" aria-label={`Delete ${r.name}`} onClick={() => remove(r)} disabled={busy} className="rounded p-1.5 text-error hover:bg-error-container/40"><Trash2 size={15} /></button>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <Preview products={products || []} rules={rules} settings={settings} />
    </div>
  );
}
