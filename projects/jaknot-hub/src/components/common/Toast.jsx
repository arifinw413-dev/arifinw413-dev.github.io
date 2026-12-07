import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

const ToastContext = createContext(null);

const TONES = {
  success: { icon: CheckCircle2, cls: 'text-tertiary', bar: 'bg-tertiary' },
  info: { icon: Info, cls: 'text-primary', bar: 'bg-primary' },
  warning: { icon: AlertTriangle, cls: 'text-amber-600', bar: 'bg-amber-500' },
  error: { icon: AlertTriangle, cls: 'text-error', bar: 'bg-error' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const show = useCallback(
    ({ tone = 'info', title, body, duration = 5000 }) => {
      idRef.current += 1;
      const id = idRef.current;
      setToasts((t) => [...t.slice(-3), { id, tone, title, body }]);
      if (duration) setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );
  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 md:bottom-6 md:inset-x-auto md:right-6 md:items-end"
        aria-live="polite"
      >
        {toasts.map((t) => {
          const tone = TONES[t.tone] || TONES.info;
          const Icon = tone.icon;
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-3 shadow-[0_4px_6px_-1px_rgba(15,23,42,0.08),0_2px_4px_-2px_rgba(15,23,42,0.04)]"
            >
              <span className={`mt-0.5 ${tone.cls}`}>
                <Icon size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-body-sm text-body-sm font-semibold text-on-surface">{t.title}</p>
                {t.body && <p className="mt-0.5 font-body-sm text-[12px] leading-4 text-on-surface-variant">{t.body}</p>}
              </div>
              <button
                aria-label="Dismiss"
                onClick={() => dismiss(t.id)}
                className="text-outline hover:text-on-surface"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
