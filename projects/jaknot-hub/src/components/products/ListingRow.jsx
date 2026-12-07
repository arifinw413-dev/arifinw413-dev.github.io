import { Link } from 'react-router-dom';
import { AlertTriangle, Info, Download } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import Button from '../common/Button';
import ProductThumb from '../common/ProductThumb';
import { Stat, Change, marginText } from './MyProductRow';
import { formatRupiah, classNames } from '../../utils/format';

/** One exported product on one marketplace: status, what the file said, how cost and margin moved, and what to do. */
export default function ListingRow({ a, busy, onToggleLive, onExportAgain }) {
  const p = a.product;
  const live = a.status === 'live';
  return (
    <Card as="article" className={classNames(a.needsAttention && 'border-l-2 border-l-amber-500')}>
      <div className="flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center lg:gap-5">
        <div className="flex min-w-0 items-start gap-3 lg:flex-1">
          <ProductThumb kind={p.kind} size={56} src={p.images?.[0]} tag={false} outOfStock={a.outOfStock} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-label-sm text-[11px] text-on-surface-variant">{p.sku}</span>
              <Badge tone={live ? 'success' : 'warning'}>{a.label}</Badge>
              {a.exportCount > 1 && <span className="font-label-sm text-[10px] text-outline">{a.exportCount} exports</span>}
              {a.rule && <span className="font-label-sm text-[10px] font-semibold text-primary">Rule: {a.rule.name}</span>}
            </div>
            <Link to={`/catalog/${p.sku}`} className="line-clamp-2 font-title-sm text-title-sm font-semibold text-on-surface hover:text-primary">{p.name}</Link>
            {a.last && <span className="block truncate font-body-sm text-[12px] text-on-surface-variant" title={a.last.category}>{a.last.category}</span>}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-outline-variant/30 pt-3 lg:w-[26rem] lg:border-0 lg:pt-0">
          <Stat label="Price in file">{formatRupiah(a.exportedPrice, { compact: true })}</Stat>
          <Stat label="Supplier cost"><Change from={a.exportedCost} to={p.supplierPrice} goodWhenLower /></Stat>
          <Stat label="Margin (est.)" tone={a.sellingAtLoss ? 'text-error' : a.thinMargin ? 'text-amber-700' : undefined}>
            {a.marginThen && a.marginNow && Math.round(a.marginThen.netMargin) !== Math.round(a.marginNow.netMargin) ? `${marginText(a.marginThen)} → ${marginText(a.marginNow)}` : marginText(a.marginNow)}
          </Stat>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 lg:w-60 lg:justify-end">
          <Link to={`/catalog/${p.sku}`} className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant hover:text-primary"><Info size={13} /> Details</Link>
          <Button size="sm" variant="secondary" icon={Download} onClick={() => onExportAgain(a)} title="Export a new file with today's price">Export again</Button>
          <Button size="sm" variant={live ? 'secondary' : 'primary'} loading={busy} onClick={() => onToggleLive(a)}>{live ? 'Unmark live' : 'Mark live'}</Button>
        </div>
      </div>

      {(a.needsAttention || a.sellingAtLoss || a.thinMargin) && (
        <ul className="flex flex-col gap-1 border-t border-outline-variant/30 px-3.5 py-2">
          {a.outOfStock && <li className="flex items-center gap-1.5 font-label-sm text-[11px] font-semibold text-error"><AlertTriangle size={12} /> Supplier out of stock: pause it on the marketplace.</li>}
          {!a.outOfStock && a.costChange > 0 && <li className="flex items-center gap-1.5 font-label-sm text-[11px] text-amber-700"><AlertTriangle size={12} /> Supplier cost {formatRupiah(a.costChange, { compact: true, signed: true })} since export. Suggested price now {formatRupiah(a.suggestedPrice, { compact: true })}.</li>}
          {a.costChange < 0 && <li className="font-label-sm text-[11px] text-tertiary">Supplier cost dropped {formatRupiah(Math.abs(a.costChange), { compact: true })}: you can lower the price or keep the extra margin.</li>}
          {a.sellingAtLoss && <li className="font-label-sm text-[11px] font-semibold text-error">At the price in the file you would lose money on every sale.</li>}
          {a.thinMargin && <li className="font-label-sm text-[11px] text-amber-700">Margin is below 10% at the price in the file.</li>}
        </ul>
      )}
    </Card>
  );
}
