import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, Loader2, Info } from 'lucide-react';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import { useToast } from '../components/common/Toast';
import { useSettings } from '../hooks/useSettings';
import { calculatePricing, LISTING_PRICE_STEP } from '../utils/pricing';
import { formatRupiah } from '../utils/format';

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

function Section({ title, subtitle, children }) {
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div>
        <h3 className="font-headline-md text-headline-md font-semibold text-on-surface">{title}</h3>
        {subtitle && <p className="font-body-sm text-body-sm text-on-surface-variant">{subtitle}</p>}
      </div>
      {children}
    </Card>
  );
}

// Draft values are kept as text so the inputs can be empty while typing; they are converted when saving.
const toDraft = (s) => ({
  packingFee: String(s.pricing.packingFee),
  tiktok: { markupPct: String(s.pricing.tiktok.markupPct), feePct: String(s.pricing.tiktok.marketplaceFeePct), quantity: String(s.tiktok.quantity), insurance: s.tiktok.shippingInsurance, weight: s.tiktok.defaultWeightGrams ?? '' },
  shopee: { markupPct: String(s.pricing.shopee.markupPct), feePct: String(s.pricing.shopee.marketplaceFeePct), quantity: String(s.shopee.quantity), weight: s.shopee.defaultWeightGrams ?? '', weightUnit: s.shopee.weightUnit, channels: { ...s.shopee.channels } },
});
const num = (v) => (v === '' || v === null ? NaN : Number(v));

export default function Settings() {
  const toast = useToast();
  const { settings, meta, loading, error, isLive, save } = useSettings();
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (settings && !draft) setDraft(toDraft(settings)); }, [settings]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (group, key, value) => setDraft((d) => ({ ...d, [group]: { ...d[group], [key]: value } }));
  const dirty = useMemo(() => !!(settings && draft) && JSON.stringify(toDraft(settings)) !== JSON.stringify(draft), [settings, draft]);

  // A worked example, so a change of fee or markup is understood before it is saved.
  const example = (g) => {
    const markupPct = num(draft?.[g]?.markupPct); const marketplaceFeePct = num(draft?.[g]?.feePct); const packingFee = num(draft?.packingFee);
    if (![markupPct, marketplaceFeePct, packingFee].every(Number.isFinite)) return null;
    return calculatePricing({ supplierPrice: 100000, packingFee, markupPct, marketplaceFeePct, additionalCosts: 0, roundUpTo: LISTING_PRICE_STEP });
  };

  const submit = async () => {
    const d = draft;
    const intOrNull = (v) => (v === '' || v === null ? null : Number(v));
    setBusy(true);
    try {
      await save({
        pricing: {
          packingFee: num(d.packingFee),
          tiktok: { markupPct: num(d.tiktok.markupPct), marketplaceFeePct: num(d.tiktok.feePct) },
          shopee: { markupPct: num(d.shopee.markupPct), marketplaceFeePct: num(d.shopee.feePct) },
        },
        tiktok: { quantity: num(d.tiktok.quantity), shippingInsurance: d.tiktok.insurance, defaultWeightGrams: intOrNull(d.tiktok.weight) },
        shopee: {
          quantity: num(d.shopee.quantity), defaultWeightGrams: intOrNull(d.shopee.weight), weightUnit: d.shopee.weightUnit,
          channels: Object.fromEntries(Object.entries(d.shopee.channels).map(([id, v]) => [id, v || null])),
        },
      });
      toast.show({ tone: 'success', title: 'Settings saved', body: 'New exports and prices use these values.' });
    } catch (e) {
      const list = Array.isArray(e.details) ? e.details.map((x) => `${x.field}: ${x.message}`).join('; ') : e.message;
      toast.show({ tone: 'error', title: 'Could not save the settings', body: list });
    } finally {
      setBusy(false);
    }
  };

  const header = (
    <div>
      <h2 className="font-headline-lg-mobile text-headline-lg-mobile tracking-tight text-on-surface md:font-headline-lg md:text-headline-lg">Settings</h2>
      <p className="font-body-sm text-body-sm text-on-surface-variant">Fees, markup and export defaults for each marketplace. Nothing here is sent to TikTok Shop or Shopee.</p>
    </div>
  );

  if (!isLive) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <Card className="p-4 text-body-sm text-on-surface-variant">
          {loading ? <span className="flex items-center gap-2"><Loader2 size={15} className="animate-spin" /> Checking the backend...</span> : 'Settings are stored by the backend, which is not running. Start it with "npm run dev" inside the server folder, then reload this page.'}
        </Card>
      </div>
    );
  }
  if (error) return <div className="flex flex-col gap-5">{header}<Card className="p-4 text-body-sm text-error">Could not load the settings: {error.message}</Card></div>;
  if (!draft) return <div className="flex flex-col gap-5">{header}<p className="flex items-center gap-2 text-body-sm text-on-surface-variant"><Loader2 size={15} className="animate-spin" /> Loading...</p></div>;

  const channels = meta?.shopeeChannels || [];
  const unchosen = channels.filter((c) => !draft.shopee.channels[c.id]).length;

  const marketplaceBlock = (g, title) => {
    const ex = example(g);
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-outline-variant/60 p-3">
        <p className="font-label-sm text-[12px] font-semibold text-on-surface">{title}</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Markup % (${meta?.markupRange?.min ?? 25}-${meta?.markupRange?.max ?? 30})`}>
            <input type="number" step="0.5" className={INPUT} value={draft[g].markupPct} onChange={(e) => set(g, 'markupPct', e.target.value)} />
          </Field>
          <Field label="Marketplace fee %">
            <input type="number" step="0.1" min="0" max="50" className={INPUT} value={draft[g].feePct} onChange={(e) => set(g, 'feePct', e.target.value)} />
          </Field>
        </div>
        <p className="font-label-sm text-[11px] text-outline">
          {ex ? `Example: a Rp100.000 product sells for ${formatRupiah(ex.sellingPrice)} and leaves about ${formatRupiah(ex.netProfit)} profit.` : 'Fill in all the numbers to see an example.'}
        </p>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {header}

      <Section title="Pricing" subtitle="Selling price = (cost + packing) x (1 + markup), grossed up so that the fee is covered, then rounded up. The fee differs by category and seller type, so copy the real percentage from each Seller Centre.">
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Packing fee (Rp)" hint="Added to every product, both marketplaces.">
            <input type="number" min="0" className={INPUT} value={draft.packingFee} onChange={(e) => setDraft((d) => ({ ...d, packingFee: e.target.value }))} />
          </Field>
          {marketplaceBlock('tiktok', 'TikTok Shop')}
          {marketplaceBlock('shopee', 'Shopee')}
        </div>
      </Section>

      <Section title="TikTok Shop export defaults">
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Stock quantity" hint="The supplier only shows in stock / out of stock, so you set the number.">
            <input type="number" min="0" className={INPUT} value={draft.tiktok.quantity} onChange={(e) => set('tiktok', 'quantity', e.target.value)} />
          </Field>
          <Field label="Shipping insurance">
            <select className={INPUT} value={draft.tiktok.insurance} onChange={(e) => set('tiktok', 'insurance', e.target.value)}>
              {(meta?.tiktokInsurance || ['Opsional', 'Wajib']).map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Weight if missing (g)" hint="Only for products without a supplier weight.">
            <input type="number" min="1" className={INPUT} value={draft.tiktok.weight} placeholder="optional" onChange={(e) => set('tiktok', 'weight', e.target.value)} />
          </Field>
        </div>
      </Section>

      <Section title="Shopee export defaults" subtitle={meta?.shopeeTemplate ? `Template: ${meta.shopeeTemplate}` : 'No Shopee template found. Put Shopee_mass_upload_*_template.xlsx in server/templates.'}>
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Stock quantity">
            <input type="number" min="0" className={INPUT} value={draft.shopee.quantity} onChange={(e) => set('shopee', 'quantity', e.target.value)} />
          </Field>
          <Field label="Weight if missing (g)" hint="Only for products without a supplier weight.">
            <input type="number" min="1" className={INPUT} value={draft.shopee.weight} placeholder="optional" onChange={(e) => set('shopee', 'weight', e.target.value)} />
          </Field>
          <Field label="Weight unit in the file" hint="Shopee's guide says gram but its example shows 0,2, which looks like kg. Test with one product, then keep what works.">
            <select className={INPUT} value={draft.shopee.weightUnit} onChange={(e) => set('shopee', 'weightUnit', e.target.value)}>
              <option value="gram">gram (Shopee's written guide)</option>
              <option value="kg">kg (like the example row)</option>
            </select>
          </Field>
        </div>

        <div className="flex flex-col gap-2">
          <p className="font-label-sm text-[11px] font-semibold uppercase text-on-surface-variant">Shipping channels</p>
          {channels.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant">The channel list comes from the Shopee template, which is not loaded.</p>
          ) : (
            <>
              <p className="flex items-start gap-1.5 text-[12px] text-on-surface-variant"><Info size={14} className="mt-0.5 shrink-0" /> Only you know which couriers your shop offers, so nothing is pre-selected. A Shopee export is refused until each channel is set.</p>
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {channels.map((c) => (
                  <Field key={c.id} label={c.label}>
                    <select className={INPUT} value={draft.shopee.channels[c.id] || ''} onChange={(e) => setDraft((d) => ({ ...d, shopee: { ...d.shopee, channels: { ...d.shopee.channels, [c.id]: e.target.value } } }))}>
                      <option value="">Not chosen yet</option>
                      <option value="Aktif">Aktif</option>
                      <option value="Tidak Aktif">Tidak Aktif</option>
                    </select>
                  </Field>
                ))}
              </div>
              {unchosen > 0 && <p className="font-label-sm text-[11px] text-amber-700">{unchosen} channel{unchosen > 1 ? 's' : ''} still to choose.</p>}
            </>
          )}
        </div>
      </Section>

      <div className="sticky bottom-3 flex items-center justify-between gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest px-4 py-3 shadow-md">
        <p className="font-label-sm text-[12px] text-on-surface-variant">{dirty ? 'You have unsaved changes.' : 'All changes are saved.'} <Link to="/catalog" className="text-primary hover:underline">Back to the catalog</Link></p>
        <Button icon={Save} loading={busy} disabled={!dirty} onClick={submit}>Save settings</Button>
      </div>
    </div>
  );
}
