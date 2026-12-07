import { useRef, useState } from 'react';
import { Bell, AlertTriangle, Info, TrendingUp } from 'lucide-react';
import { initialNotifications } from '../../data/notifications';
import { useClickOutside } from '../../hooks/useClickOutside';
import { classNames } from '../../utils/format';

const TONE = {
  error: { icon: AlertTriangle, cls: 'bg-error-container text-error' },
  warning: { icon: TrendingUp, cls: 'bg-amber-100 text-amber-700' },
  info: { icon: Info, cls: 'bg-primary-fixed text-primary' },
};

export default function NotificationMenu() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(initialNotifications);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false), open);

  const unread = items.filter((n) => n.unread).length;
  const markRead = (id) => setItems((list) => list.map((n) => (n.id === id ? { ...n, unread: false } : n)));
  const markAll = () => setItems((list) => list.map((n) => ({ ...n, unread: false })));

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-surface-container-low text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
      >
        <Bell size={17} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-error font-label-sm text-[9px] font-bold text-on-error">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-outline-variant/50 bg-surface-container-lowest shadow-[0_4px_6px_-1px_rgba(15,23,42,0.08),0_2px_4px_-2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between border-b border-outline-variant/40 px-3 py-2">
            <span className="font-title-sm text-body-sm font-semibold">Notifications</span>
            <button
              type="button"
              onClick={markAll}
              disabled={!unread}
              className="font-label-sm text-[11px] font-semibold text-primary disabled:text-outline"
            >
              Mark all read
            </button>
          </div>
          <ul className="max-h-80 divide-y divide-outline-variant/30 overflow-y-auto">
            {items.map((n) => {
              const tone = TONE[n.tone] || TONE.info;
              const Icon = tone.icon;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className={classNames('flex w-full items-start gap-2.5 px-3 py-2.5 text-left hover:bg-surface-container-low', n.unread && 'bg-primary-fixed/20')}
                  >
                    <span className={classNames('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg', tone.cls)}>
                      <Icon size={13} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-body-sm font-semibold text-on-surface">{n.title}</span>
                        <span className="shrink-0 font-currency-tabular text-[10px] text-outline">{n.time}</span>
                      </span>
                      <span className="block text-[12px] leading-4 text-on-surface-variant">{n.body}</span>
                    </span>
                    {n.unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary-container" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
