import { Check } from 'lucide-react';
import { classNames } from '../../utils/format';

/** 16px square checkbox with 4px radius, per design system. */
export default function Checkbox({ checked, onChange, disabled, label, className }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={classNames(
        'flex h-4 w-4 shrink-0 items-center justify-center rounded border-[1.5px] transition-colors',
        checked ? 'border-primary-container bg-primary-container text-white' : 'border-outline-variant bg-white',
        disabled && 'cursor-not-allowed opacity-40',
        className,
      )}
    >
      {checked && <Check size={11} strokeWidth={3.5} />}
    </button>
  );
}
