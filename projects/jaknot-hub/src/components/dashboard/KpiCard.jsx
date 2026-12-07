import Card from '../common/Card';
import { classNames } from '../../utils/format';

/** One KPI tile. `size="hero"` is the wide revenue tile; `compact` is the small count tile. */
export default function KpiCard({ label, icon: Icon, iconClass = 'text-secondary', value, valueClass, sub, subClass, aside, size = 'md', className }) {
  if (size === 'hero') {
    return (
      <Card className={classNames('flex items-center justify-between p-3.5', className)}>
        <div className="min-w-0">
          <span className="font-label-sm text-label-sm text-on-surface-variant">{label}</span>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
            <span className="font-currency-tabular text-[22px] font-semibold text-on-surface">{value}</span>
            {aside}
          </div>
        </div>
        {Icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-low text-primary">
            <Icon size={20} />
          </div>
        )}
      </Card>
    );
  }
  return (
    <Card className={classNames('flex flex-col justify-between p-3', className)}>
      <div className="flex items-center justify-between text-on-surface-variant">
        <span className="font-label-sm text-label-sm">{label}</span>
        {Icon && <Icon size={15} className={iconClass} />}
      </div>
      <div className="mt-2">
        <div className="flex items-baseline gap-1.5">
          <span className={classNames('font-currency-tabular font-semibold text-on-surface', size === 'compact' ? 'text-title-sm' : 'text-headline-md', valueClass)}>
            {value}
          </span>
          {aside}
        </div>
        {sub && <p className={classNames('mt-0.5 truncate font-label-sm text-[11px] text-on-surface-variant', subClass)}>{sub}</p>}
      </div>
    </Card>
  );
}
