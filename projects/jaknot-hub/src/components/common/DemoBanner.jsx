import { FlaskConical } from 'lucide-react';
import { classNames } from '../../utils/format';

/** Reminder that data is mocked / nothing is connected. */
export default function DemoBanner({ className, children = 'DEMO MODE: mock data only. JakartaNotebook and Shopee are not connected.' }) {
  return (
    <div
      className={classNames(
        'flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 font-label-sm text-[11px] text-amber-800',
        className,
      )}
    >
      <FlaskConical size={14} className="shrink-0" />
      <span>{children}</span>
    </div>
  );
}
