import { Loader2 } from 'lucide-react';
import { classNames } from '../../utils/format';

const VARIANTS = {
  primary: 'bg-primary text-on-primary hover:bg-on-primary-fixed-variant shadow-sm active:scale-[0.98]',
  secondary: 'bg-surface-container-lowest text-on-surface border border-outline-variant/70 hover:bg-surface-container-low',
  soft: 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface',
  softPrimary: 'bg-primary-fixed text-on-primary-fixed-variant hover:bg-primary-fixed-dim',
  dangerSoft: 'bg-error-container text-on-error-container hover:opacity-90',
  ghost: 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface',
};
const SIZES = {
  xs: 'px-2.5 py-1 text-[11px] gap-1 rounded',
  sm: 'px-3 py-1.5 text-label-sm gap-1.5 rounded-lg',
  md: 'px-3.5 py-2 text-label-md gap-1.5 rounded-lg',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  disabled = false,
  className,
  children,
  ...rest
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={classNames(
        'inline-flex items-center justify-center whitespace-nowrap font-label-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 size={size === 'xs' ? 12 : 15} className="animate-spin" /> : Icon && <Icon size={size === 'xs' ? 12 : 15} />}
      {children}
    </button>
  );
}
