import { classNames } from '../../utils/format';

const COLORS = { ok: 'bg-tertiary', demo: 'bg-amber-500', warning: 'bg-amber-500', error: 'bg-error', off: 'bg-outline' };

/** 8px connection pip; pulses for live/demo states. */
export default function StatusPip({ state = 'demo', pulse = false }) {
  return (
    <span className="relative inline-flex h-2 w-2 shrink-0" aria-hidden="true">
      {pulse && <span className={classNames('absolute inline-flex h-full w-full animate-ping rounded-full opacity-60', COLORS[state])} />}
      <span className={classNames('relative inline-flex h-2 w-2 rounded-full', COLORS[state])} />
    </span>
  );
}
