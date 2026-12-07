import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Download, AlertTriangle, Loader2 } from 'lucide-react';
import Button from '../common/Button';
import { api } from '../../services/apiClient';
import { useToast } from '../common/Toast';
import { formatRupiah } from '../../utils/format';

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

/**
 * Builds a TikTok Shop mass-upload sheet from the selected products (live mode only).
 * Categories and the category-specific required fields come from the TikTok template files the backend
 * holds (server/templates), so the owner only confirms them here. Nothing is uploaded anywhere.
 */
export default function TikTokExportDialog({ products, pricing, onClose, onExported }) {
  const toast = useToast();
  const [status, setStatus] = useState({ state: 'loading', message: '' });
  const [cats, setCats] = useState([]); // [{ path, id, template }]
  const [choice, setChoice] = useState({}); // product sku -> category path
  const [reqs, setReqs] = useState({}); // category path -> requirements
  const [props, setProps] = useState({}); // property key -> chosen value
  const [quantity, setQuantity] = useState(5);
  const [insurance, setInsurance] = useState('Opsional');
  const [weight, setWeight] = useState('');
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState([]);
  const asked = useRef(new Set());

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  // Load the category list and a suggested category for every selected product.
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

  // Fetch the required fields of each category the first time it is chosen.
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

  // Fields TikTok marks mandatory for the chosen categories (e.g. warranty type). The owner supplies the value.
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
  const waitingForRequirements = chosen.some((c) => !reqs[c]);
  const canSubmit = status.state === 'ready' && !busy && !missingCategory && !missingProps && !waitingForRequirements && Number(quantity) >= 0 && quantity !== '';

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
          pricing: { packingFee: pricing.packingFee, markupPct: pricing.markupPct, marketplaceFeePct: pricing.marketplaceFeePct },
        },
      });
      if (onExported) onExported();
      toast.show({ tone: 'info', title: 'TikTok Shop file downloaded', body: `${filename}. Upload it in Seller Center, then check the image sizes.` });
      onClose();
    } catch (e) {
      const list = e.details?.problems || (Array.isArray(e.details) ? e.details : null);
      setProblems(list && list.length ? list : [{ message: e.message }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center md:p-4" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Export TikTok Shop file" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-xl bg-surface-container-lowest shadow-xl md:rounded-xl">
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant/60 px-4 py-3">
          <div>
            <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Export TikTok Shop file</h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {products.length} product{products.length > 1 ? 's' : ''}. Uses TikTok&apos;s own template, so Seller Center accepts the columns and dropdown values as they are.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="rounded p-1 text-on-surface-variant hover:bg-surface-container-low">
            <X size={18} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          {status.state === 'loading' && (
            <p className="flex items-center gap-2 text-body-sm text-on-surface-variant"><Loader2 size={15} className="animate-spin" /> Reading the TikTok templates...</p>
          )}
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
                  <div key={p.sku} className="grid gap-2 rounded-lg border border-outline-variant/60 p-2.5 md:grid-cols-[1fr_1.2fr] md:items-center">
                    <div className="min-w-0">
                      <p className="truncate font-label-sm text-[13px] font-semibold text-on-surface" title={p.name}>{p.name}</p>
                      <p className="font-label-sm text-[11px] text-outline">{p.sku} · cost {formatRupiah(p.supplierPrice)}</p>
                    </div>
                    <select
                      aria-label={`TikTok category for ${p.name}`}
                      className={SELECT}
                      value={choice[p.sku] || ''}
                      onChange={(e) => setChoice((prev) => ({ ...prev, [p.sku]: e.target.value }))}
                    >
                      <option value="">Choose a category...</option>
                      {groups.map(([template, list]) => (
                        <optgroup key={template} label={template}>
                          {list.map((c) => <option key={c.path} value={c.path}>{c.path}</option>)}
                        </optgroup>
                      ))}
                    </select>
                  </div>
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
                  <Field label="Stock quantity" hint="The supplier only shows in stock / out of stock, so you set the number.">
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
                <p className="font-label-sm text-[11px] text-outline">
                  Selling price = the Auto-Pricing formula on this page (markup {pricing.markupPct}%, fee {pricing.marketplaceFeePct}%, packing {formatRupiah(pricing.packingFee)}), rounded up to the listing step. TikTok needs images of at least 600 x 600 px; check them after uploading.
                </p>
              </section>
            </>
          )}

          {problems.length > 0 && (
            <div role="alert" className="rounded-lg border border-error/40 bg-error-container/40 p-3">
              <p className="mb-1 flex items-center gap-1.5 font-label-sm text-[12px] font-semibold text-on-error-container"><AlertTriangle size={14} /> Fix these before exporting</p>
              <ul className="flex list-disc flex-col gap-0.5 pl-5 text-[12px] text-on-error-container">
                {problems.map((pr, i) => (
                  <li key={`${pr.sku || ''}${pr.field || ''}${i}`}>{pr.sku ? <strong>{pr.sku}: </strong> : null}{pr.message}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/60 px-4 py-3">
          <p className="font-label-sm text-[11px] text-outline">
            {missingCategory > 0 ? `${missingCategory} product${missingCategory > 1 ? 's' : ''} still need a category` : missingProps > 0 ? `${missingProps} required field${missingProps > 1 ? 's' : ''} to fill` : ''}
          </p>
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button size="sm" icon={Download} loading={busy} disabled={!canSubmit} onClick={submit}>Download .xlsx</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
