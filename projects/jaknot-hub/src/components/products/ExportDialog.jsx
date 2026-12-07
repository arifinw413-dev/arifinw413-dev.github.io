import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Download, AlertTriangle, Loader2 } from 'lucide-react';
import Button from '../common/Button';
import { api } from '../../services/apiClient';
import { useToast } from '../common/Toast';
import { useSettings } from '../../hooks/useSettings';
import { useRules } from '../../hooks/useRules';
import { resolvePricingInput } from '../../utils/pricingRules';
import { calculatePricing, LISTING_PRICE_STEP } from '../../utils/pricing';
import { classNames, formatRupiah } from '../../utils/format';

const SELECT = 'h-9 w-full min-w-0 rounded-lg border border-outline-variant bg-white px-2 text-[13px] outline-none focus:border-primary-container';
const INPUT = 'h-9 w-full min-w-0 rounded-lg border border-outline-variant bg-white px-2.5 text-[13px] outline-none focus:border-primary-container';

function Field({ label, hint, children }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="font-label-sm text-[10px] uppercase text-on-surface-variant">{label}</span>
      {children}
      {hint && <span className="font-label-sm text-[11px] text-outline">{hint}</span>}
    </label>
  );
}

function Problems({ problems }) {
  if (!problems.length) return null;
  return (
    <div role="alert" className="rounded-lg border border-error/40 bg-error-container/40 p-3">
      <p className="mb-1 flex items-center gap-1.5 font-label-sm text-[12px] font-semibold text-on-error-container"><AlertTriangle size={14} /> Fix these before exporting</p>
      <ul className="flex list-disc flex-col gap-0.5 pl-5 text-[12px] text-on-error-container">
        {problems.map((pr, i) => (
          <li key={`${pr.sku || ''}${pr.field || ''}${i}`}>{pr.sku ? <strong>{pr.sku}: </strong> : null}{pr.message}</li>
        ))}
      </ul>
    </div>
  );
}

function Footer({ hint, busy, canSubmit, onClose, onSubmit }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/60 px-4 py-3">
      <p className="font-label-sm text-[11px] text-outline">{hint}</p>
      <div className="ml-auto flex gap-2">
        <Button variant="secondary" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button size="sm" icon={Download} loading={busy} disabled={!canSubmit} onClick={onSubmit}>Download .xlsx</Button>
      </div>
    </div>
  );
}

/** What the file will sell the product for, with the same formula the server uses. */
const sellsFor = (product, marketplace, settings, rules) => {
  if (!settings) return null;
  const m = settings.pricing[marketplace];
  const eff = resolvePricingInput({ packingFee: settings.pricing.packingFee, markupPct: m.markupPct, marketplaceFeePct: m.marketplaceFeePct }, rules, product, marketplace);
  return calculatePricing({ supplierPrice: product.supplierPrice, packingFee: eff.packingFee, markupPct: eff.markupPct, marketplaceFeePct: eff.marketplaceFeePct, additionalCosts: 0, roundUpTo: LISTING_PRICE_STEP }).sellingPrice;
};

function ProductLine({ product, price, children }) {
  return (
    <div className="grid gap-2 rounded-lg border border-outline-variant/60 p-2.5 md:grid-cols-[1fr_1.2fr] md:items-center">
      <div className="min-w-0">
        <p className="truncate font-label-sm text-[13px] font-semibold text-on-surface" title={product.name}>{product.name}</p>
        <p className="font-label-sm text-[11px] text-outline">{product.sku} · cost {formatRupiah(product.supplierPrice)}{price ? ` → sells ${formatRupiah(price)}` : ''}</p>
      </div>
      {children}
    </div>
  );
}

const errorList = (e) => {
  const list = e.details?.problems || (Array.isArray(e.details) ? e.details : null);
  return list && list.length ? list : [{ message: e.message }];
};

/* ---------------------------------------------------------------- TikTok Shop */

function TikTokForm({ products, onClose, onExported, setBusy, busy }) {
  const toast = useToast();
  const { settings } = useSettings();
  const { rules } = useRules();
  const [status, setStatus] = useState({ state: 'loading', message: '' });
  const [cats, setCats] = useState([]);
  const [choice, setChoice] = useState({});
  const [reqs, setReqs] = useState({});
  const [props, setProps] = useState({});
  const [quantity, setQuantity] = useState('');
  const [insurance, setInsurance] = useState('');
  const [weight, setWeight] = useState('');
  const [problems, setProblems] = useState([]);
  const asked = useRef(new Set());
  const seeded = useRef(false);

  useEffect(() => {
    if (!settings || seeded.current) return;
    seeded.current = true;
    setQuantity(String(settings.tiktok.quantity));
    setInsurance(settings.tiktok.shippingInsurance);
    setWeight(settings.tiktok.defaultWeightGrams ?? '');
  }, [settings]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [c, s] = await Promise.all([api.tiktok.categories(), api.tiktok.suggest(products.map((p) => p.id))]);
        if (cancelled) return;
        const skuById = Object.fromEntries(products.map((p) => [p.id, p.sku]));
        setCats(c.categories);
        setChoice(Object.fromEntries(s.items.map((i) => [skuById[i.productId], i.category || ''])));
        setStatus({ state: 'ready', message: '' });
      } catch (e) {
        if (!cancelled) setStatus({ state: 'error', message: e.message });
      }
    })();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    const m = new Map();
    cats.forEach((c) => { if (!m.has(c.template)) m.set(c.template, []); m.get(c.template).push(c); });
    return [...m];
  }, [cats]);
  const chosen = useMemo(() => [...new Set(Object.values(choice).filter(Boolean))], [choice]);

  useEffect(() => {
    chosen.forEach(async (category) => {
      if (asked.current.has(category)) return;
      asked.current.add(category);
      try {
        const r = await api.tiktok.requirements(category);
        setReqs((prev) => ({ ...prev, [category]: r }));
      } catch (e) {
        asked.current.delete(category);
        setProblems([{ message: `Could not read the requirements of "${category}": ${e.message}` }]);
      }
    });
  }, [chosen]);

  const required = useMemo(() => {
    const m = new Map();
    chosen.forEach((c) => (reqs[c]?.mandatory || []).forEach((p) => {
      const prev = m.get(p.key);
      if (!prev) m.set(p.key, { ...p, categories: [c] });
      else m.set(p.key, { ...prev, categories: [...prev.categories, c], options: prev.options && p.options ? prev.options.filter((o) => p.options.includes(o)) : prev.options || p.options });
    }));
    return [...m.values()];
  }, [chosen, reqs]);

  const insuranceOptions = reqs[chosen[0]]?.shippingInsurance || ['Opsional', 'Wajib'];
  const missingCategory = products.filter((p) => !choice[p.sku]).length;
  const missingProps = required.filter((p) => !props[p.key]).length;
  const waiting = chosen.some((c) => !reqs[c]);
  const canSubmit = status.state === 'ready' && !!settings && !busy && !missingCategory && !missingProps && !waiting && quantity !== '' && Number(quantity) >= 0;

  const submit = async () => {
    setBusy(true);
    setProblems([]);
    try {
      const { filename } = await api.tiktok.exportFile({
        items: products.map((p) => ({ productId: p.id, category: choice[p.sku] || '' })),
        settings: {
          quantity: Number(quantity),
          shippingInsurance: insurance,
          ...(weight ? { defaultWeightGrams: Number(weight) } : {}),
          properties: Object.fromEntries(Object.entries(props).filter(([, v]) => v)),
        },
      });
      if (onExported) onExported();
      toast.show({ tone: 'info', title: 'TikTok Shop file downloaded', body: `${filename}. Upload it in Seller Center, then check the image sizes.` });
      onClose();
    } catch (e) {
      setProblems(errorList(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
        {status.state === 'loading' && <p className="flex items-center gap-2 text-body-sm text-on-surface-variant"><Loader2 size={15} className="animate-spin" /> Reading the TikTok templates...</p>}
        {status.state === 'error' && (
          <p className="rounded-lg border border-error/40 bg-error-container/40 px-3 py-2 text-body-sm text-on-error-container">
            {status.message}
            <span className="mt-1 block text-[12px]">Put the Bothplatforms_*_template.xlsx files from Seller Center into the server/templates folder, then reopen this window.</span>
          </p>
        )}
        {status.state === 'ready' && (
          <>
            <section className="flex flex-col gap-2">
              <h3 className="font-label-sm text-[11px] font-semibold uppercase text-on-surface-variant">1. Category per product</h3>
              {products.map((p) => (
                <ProductLine key={p.sku} product={p} price={sellsFor(p, 'tiktok', settings, rules)}>
                  <select aria-label={`TikTok category for ${p.name}`} className={SELECT} value={choice[p.sku] || ''} onChange={(e) => setChoice((prev) => ({ ...prev, [p.sku]: e.target.value }))}>
                    <option value="">Choose a category...</option>
                    {groups.map(([template, list]) => (
                      <optgroup key={template} label={template}>
                        {list.map((c) => <option key={c.path} value={c.path}>{c.path}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </ProductLine>
              ))}
              <p className="font-label-sm text-[11px] text-outline">Suggestions come from the product name. Check each one: a wrong category can get a listing rejected.</p>
            </section>

            {required.length > 0 && (
              <section className="flex flex-col gap-2">
                <h3 className="font-label-sm text-[11px] font-semibold uppercase text-on-surface-variant">2. Required by TikTok for these categories</h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {required.map((p) => (
                    <Field key={p.key} label={p.label} hint={p.categories.length > 1 ? `${p.categories.length} categories` : undefined}>
                      {p.options ? (
                        <select className={SELECT} value={props[p.key] || ''} onChange={(e) => setProps((prev) => ({ ...prev, [p.key]: e.target.value }))}>
                          <option value="">Choose...</option>
                          {p.options.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      ) : (
                        <input className={INPUT} value={props[p.key] || ''} onChange={(e) => setProps((prev) => ({ ...prev, [p.key]: e.target.value }))} />
                      )}
                    </Field>
                  ))}
                </div>
                <p className="font-label-sm text-[11px] text-outline">The same answer is applied to every product with that category. Choose what is true for the products you are listing.</p>
              </section>
            )}

            <section className="flex flex-col gap-2">
              <h3 className="font-label-sm text-[11px] font-semibold uppercase text-on-surface-variant">{required.length > 0 ? '3' : '2'}. Stock and shipping</h3>
              <div className="grid gap-3 md:grid-cols-3">
                <Field label="Stock quantity" hint="Default from Settings.">
                  <input type="number" min="0" max="999999" className={INPUT} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                </Field>
                <Field label="Shipping insurance">
                  <select className={SELECT} value={insurance} onChange={(e) => setInsurance(e.target.value)}>
                    {insuranceOptions.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </Field>
                <Field label="Weight if missing (g)" hint="Only used for products without a supplier weight.">
                  <input type="number" min="1" className={INPUT} value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="optional" />
                </Field>
              </div>
              {settings && (
                <p className="font-label-sm text-[11px] text-outline">
                  Prices use your TikTok settings (markup {settings.pricing.tiktok.markupPct}%, fee {settings.pricing.tiktok.marketplaceFeePct}%, packing {formatRupiah(settings.pricing.packingFee)}); change them in <Link to="/settings" onClick={onClose} className="text-primary hover:underline">Settings</Link>. TikTok needs images of at least 600 x 600 px.
                </p>
              )}
            </section>
          </>
        )}
        <Problems problems={problems} />
      </div>
      <Footer busy={busy} canSubmit={canSubmit} onClose={onClose} onSubmit={submit}
        hint={missingCategory > 0 ? `${missingCategory} product${missingCategory > 1 ? 's' : ''} still need a category` : missingProps > 0 ? `${missingProps} required field${missingProps > 1 ? 's' : ''} to fill` : ''} />
    </>
  );
}

/* --------------------------------------------------------------------- Shopee */

function ShopeeForm({ products, onClose, onExported, setBusy, busy }) {
  const toast = useToast();
  const { settings } = useSettings();
  const { rules } = useRules();
  const [status, setStatus] = useState({ state: 'loading', message: '' });
  const [meta, setMeta] = useState(null);
  const [choice, setChoice] = useState({});
  const [quantity, setQuantity] = useState('');
  const [weight, setWeight] = useState('');
  const [problems, setProblems] = useState([]);
  const seeded = useRef(false);

  useEffect(() => {
    if (!settings || seeded.current) return;
    seeded.current = true;
    setQuantity(String(settings.shopee.quantity));
    setWeight(settings.shopee.defaultWeightGrams ?? '');
  }, [settings]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [c, s] = await Promise.all([api.shopee.categories(), api.shopee.suggest(products.map((p) => p.id))]);
        if (cancelled) return;
        const skuById = Object.fromEntries(products.map((p) => [p.id, p.sku]));
        setMeta(c);
        setChoice(Object.fromEntries(s.items.map((i) => [skuById[i.productId], i.category || ''])));
        setStatus({ state: 'ready', message: '' });
      } catch (e) {
        if (!cancelled) setStatus({ state: 'error', message: e.message });
      }
    })();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    const m = new Map();
    (meta?.categories || []).forEach((c) => {
      const [top, ...rest] = c.path.split('/');
      if (!m.has(top)) m.set(top, []);
      m.get(top).push({ code: c.code, label: rest.join('/') || top });
    });
    return [...m];
  }, [meta]);

  const unsetChannels = settings && meta ? meta.channels.filter((c) => !settings.shopee.channels[c.id]) : [];
  const canSubmit = status.state === 'ready' && !!settings && !busy && unsetChannels.length === 0 && quantity !== '' && Number(quantity) >= 0;

  const submit = async () => {
    setBusy(true);
    setProblems([]);
    try {
      const { filename } = await api.shopee.exportFile({
        items: products.map((p) => ({ productId: p.id, category: choice[p.sku] || '' })),
        settings: { quantity: Number(quantity), ...(weight ? { defaultWeightGrams: Number(weight) } : {}) },
      });
      if (onExported) onExported();
      toast.show({ tone: 'info', title: 'Shopee file downloaded', body: `${filename}. Upload it in Seller Centre (Mass Upload) and check the weight on the first product.` });
      onClose();
    } catch (e) {
      setProblems(errorList(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
        {status.state === 'loading' && <p className="flex items-center gap-2 text-body-sm text-on-surface-variant"><Loader2 size={15} className="animate-spin" /> Reading the Shopee template...</p>}
        {status.state === 'error' && (
          <p className="rounded-lg border border-error/40 bg-error-container/40 px-3 py-2 text-body-sm text-on-error-container">
            {status.message}
            <span className="mt-1 block text-[12px]">Put Shopee_mass_upload_*_template.xlsx from Seller Centre into the server/templates folder, then reopen this window.</span>
          </p>
        )}
        {status.state === 'ready' && (
          <>
            {unsetChannels.length > 0 && (
              <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
                Choose Aktif or Tidak Aktif for the shipping channels ({unsetChannels.map((c) => c.label).join(', ')}) first. Only you know which couriers your shop offers.{' '}
                <Link to="/settings" onClick={onClose} className="font-semibold underline">Open Settings</Link>
              </p>
            )}
            <section className="flex flex-col gap-2">
              <h3 className="font-label-sm text-[11px] font-semibold uppercase text-on-surface-variant">1. Category per product</h3>
              {products.map((p) => (
                <ProductLine key={p.sku} product={p} price={sellsFor(p, 'shopee', settings, rules)}>
                  <select aria-label={`Shopee category for ${p.name}`} className={SELECT} value={choice[p.sku] || ''} onChange={(e) => setChoice((prev) => ({ ...prev, [p.sku]: e.target.value }))}>
                    <option value="">Let Shopee suggest a category</option>
                    {groups.map(([top, list]) => (
                      <optgroup key={top} label={top}>
                        {list.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </ProductLine>
              ))}
              <p className="font-label-sm text-[11px] text-outline">Suggestions come from the product name. Leaving a category blank is allowed: Shopee picks one when you upload, and you can still change it in Seller Centre.</p>
            </section>

            <section className="flex flex-col gap-2">
              <h3 className="font-label-sm text-[11px] font-semibold uppercase text-on-surface-variant">2. Stock and weight</h3>
              <div className="grid gap-3 md:grid-cols-3">
                <Field label="Stock quantity" hint="Default from Settings.">
                  <input type="number" min="0" className={INPUT} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                </Field>
                <Field label="Weight if missing (g)" hint="Only used for products without a supplier weight.">
                  <input type="number" min="1" className={INPUT} value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="optional" />
                </Field>
              </div>
              {settings && (
                <p className="font-label-sm text-[11px] text-outline">
                  Prices use your Shopee settings (markup {settings.pricing.shopee.markupPct}%, fee {settings.pricing.shopee.marketplaceFeePct}%); weight is written in {settings.shopee.weightUnit === 'kg' ? 'kilograms' : 'grams'}; shipping channels follow Settings. Change them in <Link to="/settings" onClick={onClose} className="text-primary hover:underline">Settings</Link>.
                </p>
              )}
            </section>
          </>
        )}
        <Problems problems={problems} />
      </div>
      <Footer busy={busy} canSubmit={canSubmit} onClose={onClose} onSubmit={submit} hint={unsetChannels.length ? 'Shipping channels are not set yet' : ''} />
    </>
  );
}

/* ---------------------------------------------------------------------- shell */

const TABS = [
  { id: 'tiktok', label: 'TikTok Shop' },
  { id: 'shopee', label: 'Shopee' },
];

/** Builds a mass-upload sheet from the selected products. Live mode only; nothing is uploaded anywhere. */
export default function ExportDialog({ products, initialMarketplace = 'tiktok', onClose, onExported }) {
  const [marketplace, setMarketplace] = useState(initialMarketplace);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const Form = marketplace === 'shopee' ? ShopeeForm : TikTokForm;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center md:p-4" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Export mass-upload file" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-xl bg-surface-container-lowest shadow-xl md:rounded-xl">
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant/60 px-4 pt-3">
          <div className="pb-2">
            <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Export mass-upload file</h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {products.length} product{products.length > 1 ? 's' : ''}. The file is built on the marketplace&apos;s own template, so Seller Center accepts the columns and values as they are.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="rounded p-1 text-on-surface-variant hover:bg-surface-container-low"><X size={18} /></button>
        </div>
        <div role="tablist" aria-label="Marketplace" className="flex gap-1 border-b border-outline-variant/60 px-3">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={marketplace === t.id} disabled={busy} onClick={() => setMarketplace(t.id)}
              className={classNames('-mb-px border-b-2 px-3 py-2 font-label-sm text-[13px] font-semibold', marketplace === t.id ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface')}>
              {t.label}
            </button>
          ))}
        </div>
        <Form key={marketplace} products={products} onClose={onClose} onExported={onExported} setBusy={setBusy} busy={busy} />
      </div>
    </div>
  );
}
