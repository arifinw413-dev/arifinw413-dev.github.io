import { useState } from 'react';
import { Calculator, AlertTriangle, Info } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import Checkbox from '../common/Checkbox';
import { MARKUP_PRESETS, MARKUP_RANGE, MARKETPLACE_FEE_BREAKDOWN } from '../../utils/pricing';
import { formatRupiah, formatPercent, classNames } from '../../utils/format';

function MoneyInput({ label, value, onChange, prefix = 'IDR', suffix, step = 500, id }) {
  return (
    <label htmlFor={id} className="flex flex-col gap-1">
      <span className="font-label-sm text-[11px] text-on-surface-variant">{label}</span>
      <div className="flex h-9 items-stretch overflow-hidden rounded-lg border border-outline-variant bg-white focus-within:border-primary-container focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.12)]">
        {prefix && <span className="flex items-center bg-slate-50 px-2 font-label-sm text-[11px] text-outline">{prefix}</span>}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          step={step}
          value={value}
          onChange={(e) => onChange(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
          className="min-w-0 flex-1 bg-transparent px-2.5 text-right font-currency-tabular text-[13px] outline-none"
        />
        {suffix && <span className="flex items-center bg-slate-50 px-2 font-label-sm text-[11px] text-outline">{suffix}</span>}
      </div>
    </label>
  );
}

/** Pure presentation: all numbers come from useProductPricing -> utils/pricing. */
export default function PricingCalculator({ product, calc, flags, onFlags }) {
  const { pricing, deductions } = calc;
  const [open, setOpen] = useState(false);
  const outsideRange = pricing.markupPct < MARKUP_RANGE.min || pricing.markupPct > MARKUP_RANGE.max;

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Calculator size={17} className="text-primary" />
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Pricing &amp; Margin Engine</h2>
        </div>
        <Badge tone="demo">Live simulator</Badge>
      </div>

      <div className="flex items-center justify-between rounded-lg bg-surface-container-low p-3">
        <div>
          <span className="block font-label-sm text-[11px] font-semibold text-on-surface-variant">JakartaNotebook Buy Cost</span>
          <span className="font-label-sm text-[10px] text-outline">Mock supplier price (demo)</span>
        </div>
        <span className="font-currency-tabular text-[18px] font-semibold text-on-surface">{formatRupiah(product.supplierPrice)}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <MoneyInput id="packing" label="Packing & warehouse labor" value={calc.packingFee} onChange={calc.setPackingFee} />
        <MoneyInput id="additional" label="Additional costs" value={calc.additionalCosts} onChange={calc.setAdditionalCosts} />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-label-sm text-[11px] text-on-surface-variant">Target profit margin markup</span>
          <span className="font-currency-tabular text-[12px] font-semibold text-primary">{calc.markupPct}%</span>
        </div>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Markup percentage">
          {MARKUP_PRESETS.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={calc.markupPct === m}
              onClick={() => calc.setMarkupPct(m)}
              className={classNames(
                'h-9 rounded-lg border font-currency-tabular text-[13px] font-semibold transition-colors',
                calc.markupPct === m ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant bg-white text-on-surface hover:bg-surface-container-low',
              )}
            >
              {m}%
            </button>
          ))}
        </div>
        {outsideRange && (
          <p className="mt-1.5 flex items-center gap-1 font-label-sm text-[10px] text-amber-700">
            <AlertTriangle size={11} /> Outside the recommended {MARKUP_RANGE.min}-{MARKUP_RANGE.max}% markup range.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="font-label-sm text-[11px] font-semibold uppercase text-on-surface-variant">Automated marketplace deductions</span>
        <div className="flex items-start justify-between gap-3 text-body-sm">
          <span className="text-on-surface-variant">Shopee category fee ({MARKETPLACE_FEE_BREAKDOWN.categoryFeePct}% + {MARKETPLACE_FEE_BREAKDOWN.paymentFeePct}% payment)</span>
          <span className="shrink-0 font-currency-tabular text-[13px] font-medium">{formatRupiah(deductions.categoryAndPayment)}</span>
        </div>
        <div className="flex items-start justify-between gap-3 text-body-sm">
          <span className="text-on-surface-variant">Gratis Ongkir XTRA (subsidy {MARKETPLACE_FEE_BREAKDOWN.freeShippingProgramPct}%)</span>
          <span className="shrink-0 font-currency-tabular text-[13px] font-medium">{formatRupiah(deductions.freeShipping)}</span>
        </div>
        <div className="flex items-center justify-between border-t border-outline-variant/40 pt-1.5 text-body-sm">
          <span className="font-medium">Combined take rate</span>
          <span className="font-currency-tabular text-[13px] font-semibold">{formatPercent(calc.marketplaceFeePct)} total gross</span>
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-1 self-start font-label-sm text-[11px] font-semibold text-primary">
          <Info size={12} /> {open ? 'Hide' : 'Edit'} marketplace fee
        </button>
        {open && (
          <div className="grid grid-cols-2 gap-3">
            <MoneyInput id="fee" label="Marketplace fee (total)" value={calc.marketplaceFeePct} onChange={(v) => calc.setMarketplaceFeePct(Math.min(v, 50))} prefix={null} suffix="%" step={0.5} />
            <p className="self-end font-label-sm text-[10px] leading-4 text-outline">The catalog estimate uses the category fee only (6.5%). Here payment and Free Shipping XTRA are included.</p>
          </div>
        )}
      </div>

      <div className="rounded-xl bg-gradient-to-br from-primary to-primary-container p-4 text-white">
        <div className="flex items-center justify-between">
          <span className="font-label-sm text-[11px] uppercase text-white/80">Recommended Shopee price</span>
          <span className="rounded bg-white/20 px-1.5 py-0.5 font-label-sm text-[10px] font-semibold uppercase">Optimized</span>
        </div>
        <p data-testid="selling-price" className="mt-1 font-currency-tabular text-[28px] font-semibold leading-9">{formatRupiah(pricing.sellingPrice)}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-white/10 p-3">
          <div>
            <span className="block font-label-sm text-[10px] uppercase text-white/75">Est. net profit / unit</span>
            <span data-testid="net-profit" className="font-currency-tabular text-[16px] font-semibold">{formatRupiah(pricing.netProfit)}</span>
          </div>
          <div>
            <span className="block font-label-sm text-[10px] uppercase text-white/75">Effective margin</span>
            <span data-testid="net-margin" className="font-currency-tabular text-[16px] font-semibold">{formatPercent(pricing.netMargin)}</span>
          </div>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 font-label-sm text-[11px] text-white/85">
          <dt>Base cost</dt><dd className="text-right font-currency-tabular">{formatRupiah(pricing.baseCost)}</dd>
          <dt>Marketplace fees</dt><dd className="text-right font-currency-tabular">{formatRupiah(pricing.marketplaceFee)}</dd>
          <dt className="font-semibold">Total costs</dt><dd className="text-right font-currency-tabular font-semibold">{formatRupiah(pricing.totalCosts)}</dd>
        </dl>
      </div>

      <div className="flex flex-col gap-3">
        <label className="flex cursor-pointer items-start gap-2.5">
          <Checkbox checked={flags.autoAdjust} onChange={() => onFlags({ ...flags, autoAdjust: !flags.autoAdjust })} label="Auto-adjust Shopee price" className="mt-0.5" />
          <span>
            <span className="block text-body-sm font-semibold">Auto-adjust Shopee price</span>
            <span className="block text-[12px] leading-4 text-on-surface-variant">Recompute and sync price whenever the JakartaNotebook base cost changes.</span>
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-2.5">
          <Checkbox checked={flags.stockShield} onChange={() => onFlags({ ...flags, stockShield: !flags.stockShield })} label="Zero-stock delist safety shield" className="mt-0.5" />
          <span>
            <span className="block text-body-sm font-semibold">Zero-stock delist safety shield</span>
            <span className="block text-[12px] leading-4 text-on-surface-variant">Freeze the listing or set stock to 0 when supplier inventory hits 2 units or fewer.</span>
          </span>
        </label>
      </div>
    </Card>
  );
}
