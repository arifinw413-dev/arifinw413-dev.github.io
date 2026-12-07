import { classNames } from '../../utils/format';

/** Segmented control (Today / 7D / 30D, markup presets...). */
export default function Segmented({ options, value, onChange, size = 'md', className, ariaLabel }) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={classNames('inline-flex items-center gap-1 rounded-lg bg-surface-container-low p-1', className)}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={classNames(
              'rounded font-label-sm font-medium transition-all',
              size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1.5 text-label-sm',
              active
                ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface',
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
