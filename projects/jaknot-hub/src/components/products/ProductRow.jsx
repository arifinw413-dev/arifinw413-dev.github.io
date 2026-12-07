import { Link } from 'react-router-dom';
import { ArrowRight, Info, ExternalLink, Tag, BellRing, Replace, Download } from 'lucide-react';
import Card from '../common/Card';
import Checkbox from '../common/Checkbox';
import Button from '../common/Button';
import ProductThumb from '../common/ProductThumb';
import { isSelectable, describeStock } from '../../utils/catalog';
import { describeTikTok } from '../../utils/tiktok';
import { formatRupiah, formatPercent, classNames } from '../../utils/format';

const STATE_BADGE = {
  ready: { label: 'Ready to Import', cls: 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant' },
  active: { label: 'Active on Shopee', cls: 'bg-primary-fixed text-on-primary-fixed' },
  supplier_oos: { label: 'Supplier OOS', cls: 'bg-error-container text-on-error-container' },
  draft: { label: 'Draft (Demo)', cls: 'bg-amber-100 text-amber-700' },
  published_demo: { label: 'Published (Demo)', cls: 'bg-amber-100 text-amber-700' },
};

function Metric({ label, value, valueClass, foot, footClass }) {
  return (
    <div className="min-w-0">
      <span className="block font-label-sm text-[10px] uppercase text-on-surface-variant">{label}</span>
      <span className={classNames('block truncate font-currency-tabular text-currency-tabular font-semibold', valueClass)}>{value}</span>
      <span className={classNames('block truncate font-label-sm text-[10px]', footClass)}>{foot}</span>
    </div>
  );
}

const shortDate = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };

export default function ProductRow({ row, selected, onToggle, onImport, onNotify, onAlternative, onMarkLive, importing, exportMode = false }) {
  const { product: p, pricing, importState, stockStatus, rule } = row;
  const badge = exportMode && importState === 'ready' ? { label: 'Ready to Export', cls: STATE_BADGE.ready.cls } : STATE_BADGE[importState];
  const selectable = isSelectable(importState);
  const tt = describeTikTok(p);
  const sp = p.shopee && p.shopee.status !== 'not_exported' ? p.shopee : null; // Shopee file exported by this app (no Shopee connection)
  const stockFoot = describeStock(p).foot;
  const stockFootClass = stockStatus === 'out' ? 'text-error' : stockStatus === 'low' ? 'text-amber-700' : stockStatus === 'unknown' ? 'text-outline' : 'text-tertiary';

  return (
    <Card as="article" className={classNames('transition-colors', selected && 'border-primary-container bg-primary-fixed/20 border-l-2 border-l-primary-container', importState === 'supplier_oos' && 'opacity-90')}>
      <div className="flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center lg:gap-5">
        <div className="flex min-w-0 items-start gap-3 lg:flex-1">
          <Checkbox checked={selected} disabled={!selectable} onChange={onToggle} label={`Select ${p.name}`} className="mt-1" />
          <ProductThumb kind={p.kind} size={64} src={p.images?.[0]} tag={p.live ? false : undefined} outOfStock={stockStatus === 'out'} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-label-sm text-[11px] text-on-surface-variant">{p.sku}</span>
              <span className={classNames('rounded px-1.5 py-0.5 font-label-sm text-[10px] font-semibold', badge.cls)}>{badge.label}</span>
              {p.isNewToday && <span className="rounded bg-primary-fixed px-1 font-label-sm text-[9px] font-bold uppercase text-primary">New</span>}
            </div>
            <Link to={`/catalog/${p.sku}`} className="mt-0.5 line-clamp-2 font-title-sm text-title-sm font-semibold text-on-surface hover:text-primary">
              {p.name}
            </Link>
            <span className="font-body-sm text-[12px] text-on-surface-variant">{p.category}</span>
            {tt.status !== 'not_exported' && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={classNames('rounded px-1.5 py-0.5 font-label-sm text-[10px] font-semibold', tt.status === 'live' ? 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant' : 'bg-amber-100 text-amber-700')}>{tt.label}</span>
                {onMarkLive && (
                  <button type="button" onClick={() => onMarkLive(p, tt.status !== 'live', 'tiktok')} className="font-label-sm text-[10px] font-semibold text-primary hover:underline">
                    {tt.status === 'live' ? 'Unmark live' : 'Mark live'}
                  </button>
                )}
                {tt.warnings.map((w) => (
                  <span key={w.code} className={classNames('font-label-sm text-[10px] font-semibold', w.tone === 'error' ? 'text-error' : w.tone === 'warning' ? 'text-amber-700' : 'text-tertiary')}>
                    {w.code === 'SUPPLIER_OOS' ? 'Supplier out of stock: pause it on TikTok' : `Supplier cost ${formatRupiah(w.costChange, { compact: true, signed: true })} since export`}
                  </span>
                ))}
              </div>
            )}
            {sp && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={classNames('rounded px-1.5 py-0.5 font-label-sm text-[10px] font-semibold', sp.status === 'live' ? 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant' : 'bg-amber-100 text-amber-700')}>
                  Shopee · {sp.status === 'live' ? 'Live' : `Exported ${shortDate(sp.lastExport?.exportedAt)}`}
                </span>
                {onMarkLive && (
                  <button type="button" onClick={() => onMarkLive(p, sp.status !== 'live', 'shopee')} className="font-label-sm text-[10px] font-semibold text-primary hover:underline">
                    {sp.status === 'live' ? 'Unmark live' : 'Mark live'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-outline-variant/30 pt-3 lg:w-[26rem] lg:border-0 lg:pt-0">
          <Metric label="Cost Base" value={formatRupiah(p.supplierPrice, { compact: true })} foot={stockFoot} footClass={stockFootClass} />
          <Metric label="Target Shopee" value={formatRupiah(pricing.sellingPrice, { compact: true })} valueClass="text-primary" foot={rule ? `Rule: ${rule.name}` : p.tagline || 'Auto-formula'} footClass={rule ? 'font-semibold text-primary' : 'text-on-surface-variant'} />
          <Metric label="Est. Margin" value={formatRupiah(pricing.netProfit, { compact: true })} valueClass="text-tertiary" foot={`+${formatPercent(pricing.netMargin, 0)}`} footClass="font-semibold text-tertiary" />
        </div>

        <div className="flex items-center justify-between gap-2 lg:w-60 lg:justify-end">
          {importState === 'ready' && (
            <>
              <Link to={`/catalog/${p.sku}`} className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant hover:text-primary">
                <Info size={13} /> Details
              </Link>
              <Button size="sm" icon={exportMode ? Download : ArrowRight} loading={importing} onClick={onImport} className="flex-1 lg:flex-none">
                {exportMode ? 'Export to Shopee' : 'Import to Shopee'}
              </Button>
            </>
          )}
          {importState === 'active' && (
            <>
              <button type="button" onClick={onNotify} className="flex items-center gap-1 font-label-sm text-label-sm font-medium text-primary">
                <ExternalLink size={13} /> View on Shopee
              </button>
              <Link to={`/catalog/${p.sku}`} className="flex items-center gap-1 rounded-lg bg-surface-container-low px-3 py-1.5 font-label-sm text-label-sm font-semibold text-on-surface hover:bg-surface-container">
                <Tag size={13} /> Update Price
              </Link>
            </>
          )}
          {importState === 'supplier_oos' && (
            <>
              <button type="button" onClick={onNotify} className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant hover:text-primary">
                <BellRing size={13} /> Stock Alert
              </button>
              <Button size="sm" variant="soft" icon={Replace} onClick={onAlternative}>Alternative</Button>
            </>
          )}
          {(importState === 'draft' || importState === 'published_demo') && (
            <>
              <Link to={`/catalog/${p.sku}`} className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant hover:text-primary">
                <Info size={13} /> Details
              </Link>
              <Link to={`/catalog/${p.sku}`} className="flex items-center gap-1 rounded-lg bg-surface-container-low px-3 py-1.5 font-label-sm text-label-sm font-semibold text-on-surface hover:bg-surface-container">
                {importState === 'draft' ? 'Open Draft' : 'View'} <ArrowRight size={13} />
              </Link>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
