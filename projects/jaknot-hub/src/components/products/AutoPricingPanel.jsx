import { useState } from 'react';
import { Calculator, SlidersHorizontal, RotateCcw } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import { calculatePricing, MARKUP_RANGE, LISTING_PRICE_STEP } from '../../utils/pricing';
import { CATALOG_PRICING_DEFAULTS } from '../../hooks/useCatalog';
import { formatRupiah, formatRupiahShort } from '../../utils/format';

const DEMO_BASE = 100000;

function NumberField({ label, value, onChange, suffix, step = 1, min = 0, max }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-label-sm text-[10px] uppercase text-on-surface-variant">{label}</span>
      <div className="flex h-9 items-stretch overflow-hidden rounded-lg border border-outline-variant bg-white focus-within:border-primary-container focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.12)]">
        <input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
          className="min-w-0 flex-1 bg-transparent px-2.5 font-currency-tabular text-[13px] outline-none"
        />
        <span className="flex items-center bg-slate-50 px-2 font-label-sm text-[11px] text-outline">{suffix}</span>
      </div>
    </label>
  );
}

/** Auto-pricing engine panel: shows the active formula and lets the user edit it. */
export default function AutoPricingPanel({ settings, onChange }) {
  const [editing, setEditing] = useState(false);
  const demo = calculatePricing({ ...settings, supplierPrice: DEMO_BASE, roundUpTo: LISTING_PRICE_STEP });
  const feeRate = settings.marketplaceFeePct / 100;
  const patch = (p) => onChange({ ...settings, ...p });

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Calculator size={17} className="text-primary" />
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Auto-Pricing Engine</h2>
        </div>
        <Button size="xs" variant="softPrimary" icon={SlidersHorizontal} onClick={() => setEditing((e) => !e)} aria-expanded={editing}>
          {editing ? 'Done' : 'Edit Formula'}
        </Button>
      </div>

      <div className="flex flex-col gap-1 rounded bg-surface-container-low p-2.5 font-label-sm text-[11px] text-on-surface-variant">
        <p>
          <span className="font-semibold text-on-surface">Active Algorithm:</span> Base + {formatRupiah(settings.packingFee, { compact: true })} Pack + {settings.markupPct}% Markup + Shopee ({settings.marketplaceFeePct}%)
        </p>
        <p className="rounded bg-white/70 p-1.5 font-currency-tabular text-[11px]">
          Formula: (Supplier + {settings.packingFee}) × {(1 + settings.markupPct / 100).toFixed(2)} / (1 - {feeRate})
        </p>
      </div>

      {editing && (
        <div className="grid gap-3 rounded-lg border border-outline-variant/50 p-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 sm:col-span-1">
            <span className="flex items-center justify-between font-label-sm text-[10px] uppercase text-on-surface-variant">
              Markup <span className="font-currency-tabular text-[12px] font-semibold text-primary">{settings.markupPct}%</span>
            </span>
            <input
              type="range"
              min={MARKUP_RANGE.min}
              max={MARKUP_RANGE.max}
              step={1}
              value={settings.markupPct}
              onChange={(e) => patch({ markupPct: Number(e.target.value) })}
              aria-label="Markup percentage"
            />
            <span className="flex justify-between font-label-sm text-[10px] text-outline">
              <span>{MARKUP_RANGE.min}%</span>
              <span>{MARKUP_RANGE.max}%</span>
            </span>
          </label>
          <NumberField label="Packing fee" value={settings.packingFee} onChange={(v) => patch({ packingFee: v })} suffix="IDR" step={500} />
          <NumberField label="Marketplace fee" value={settings.marketplaceFeePct} onChange={(v) => patch({ marketplaceFeePct: Math.min(v, 50) })} suffix="%" step={0.5} max={50} />
          <div className="sm:col-span-3">
            <Button size="xs" variant="ghost" icon={RotateCcw} onClick={() => onChange(CATALOG_PRICING_DEFAULTS)}>
              Reset to default
            </Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 items-end gap-2 border-t border-outline-variant/30 pt-3 sm:grid-cols-4">
        <div>
          <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">Base Demo</span>
          <span className="font-currency-tabular text-currency-tabular font-semibold">{formatRupiah(DEMO_BASE, { compact: true })}</span>
        </div>
        <div>
          <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">+ Packing</span>
          <span className="font-currency-tabular text-currency-tabular font-semibold">{formatRupiah(settings.packingFee, { compact: true })}</span>
        </div>
        <div>
          <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">= Shopee Price</span>
          <span className="font-currency-tabular text-currency-tabular font-bold text-primary">{formatRupiah(demo.sellingPrice, { compact: true })}</span>
        </div>
        <div>
          <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">Est. Net Profit</span>
          <span className="font-currency-tabular text-currency-tabular font-bold text-tertiary">+{formatRupiahShort(demo.netProfit)}</span>
        </div>
      </div>
    </Card>
  );
}
