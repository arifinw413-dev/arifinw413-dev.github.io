import { classNames } from '../../utils/format';

const TONES = {
  success: 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant',
  info: 'bg-primary-fixed text-on-primary-fixed',
  neutral: 'bg-secondary-container text-on-secondary-container',
  warning: 'bg-amber-100 text-amber-700',
  error: 'bg-error-container text-on-error-container',
  solidError: 'bg-error text-on-error',
  demo: 'bg-amber-100 text-amber-700',
};

/** Compact, non-pill status tag (design system: 4px radius, mono 11px). */
export default function Badge({ tone = 'neutral', icon: Icon, className, children }) {
  return (
    <span
      className={classNames(
        'inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-label-sm text-[10px] font-semibold uppercase tracking-wider',
        TONES[tone],
        className,
      )}
    >
      {Icon && <Icon size={11} />}
      {children}
    </span>
  );
}
