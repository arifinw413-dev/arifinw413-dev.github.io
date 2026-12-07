import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plug, Settings, LogOut } from 'lucide-react';
import { useClickOutside } from '../../hooks/useClickOutside';

export default function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false), open);
  const item = 'flex w-full items-center gap-2 px-3 py-2 text-body-sm text-on-surface hover:bg-surface-container-low';

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label="Profile menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-container font-label-sm text-[12px] font-semibold text-white ring-2 ring-white"
      >
        A
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-outline-variant/50 bg-surface-container-lowest shadow-[0_4px_6px_-1px_rgba(15,23,42,0.08),0_2px_4px_-2px_rgba(15,23,42,0.04)]">
          <div className="border-b border-outline-variant/40 px-3 py-2.5">
            <p className="text-body-sm font-semibold text-on-surface">Admin</p>
            <p className="font-label-sm text-[11px] text-on-surface-variant">JaknotStore.id (demo)</p>
          </div>
          <Link to="/integrations" className={item} onClick={() => setOpen(false)}>
            <Plug size={15} /> Integrations
          </Link>
          <Link to="/settings" className={item} onClick={() => setOpen(false)}>
            <Settings size={15} /> Settings
          </Link>
          <button type="button" disabled className={`${item} cursor-not-allowed text-outline hover:bg-transparent`}>
            <LogOut size={15} /> Sign out
            <span className="ml-auto rounded bg-surface-container px-1 font-label-sm text-[9px] uppercase">Demo</span>
          </button>
        </div>
      )}
    </div>
  );
}
