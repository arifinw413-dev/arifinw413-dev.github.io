import { useState } from 'react';
import { classNames } from '../../utils/format';

/** Simple self-contained product illustrations (no remote images, no external hosts). */
const ART = {
  mouse: (
    <>
      <path d="M40 14c-10 0-17 8-17 20v14c0 10 7 18 17 18s17-8 17-18V34c0-12-7-20-17-20z" fill="#e5eeff" stroke="#434655" strokeWidth="2" />
      <path d="M40 14v22M23 36h34" stroke="#434655" strokeWidth="2" />
      <rect x="37" y="20" width="6" height="10" rx="3" fill="#2563eb" />
    </>
  ),
  keyboard: (
    <>
      <rect x="8" y="24" width="64" height="34" rx="5" fill="#213145" />
      {[0, 1, 2].map((r) =>
        Array.from({ length: 9 }, (_, c) => (
          <rect key={`${r}-${c}`} x={12 + c * 6.3} y={28 + r * 8} width="5" height="6" rx="1.2" fill={r === 1 ? '#6ffbbe' : '#eaf1ff'} opacity={r === 1 ? 0.9 : 1} />
        )),
      )}
      <rect x="22" y="52" width="36" height="4" rx="1.5" fill="#eaf1ff" />
    </>
  ),
  hub: (
    <>
      <rect x="12" y="30" width="56" height="20" rx="6" fill="#c3c6d7" stroke="#434655" strokeWidth="2" />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={19 + i * 9} y="36" width="6" height="8" rx="1.5" fill="#213145" />
      ))}
      <path d="M68 40h8" stroke="#434655" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  router: (
    <>
      <path d="M22 30L16 12M58 30l6-18" stroke="#434655" strokeWidth="3" strokeLinecap="round" />
      <rect x="10" y="30" width="60" height="24" rx="5" fill="#fff" stroke="#434655" strokeWidth="2" />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={22 + i * 9} cy="42" r="2" fill={i < 3 ? '#4edea3' : '#ba1a1a'} />
      ))}
      <rect x="54" y="39" width="10" height="6" rx="2" fill="#dce9ff" />
    </>
  ),
  cable: (
    <>
      <circle cx="40" cy="40" r="20" fill="none" stroke="#213145" strokeWidth="5" />
      <circle cx="40" cy="40" r="12" fill="none" stroke="#434655" strokeWidth="3" />
      <rect x="54" y="52" width="16" height="8" rx="2" fill="#c3c6d7" stroke="#434655" strokeWidth="1.5" />
      <rect x="8" y="22" width="14" height="8" rx="2" fill="#c3c6d7" stroke="#434655" strokeWidth="1.5" />
    </>
  ),
  ssd: (
    <>
      <rect x="14" y="18" width="52" height="44" rx="5" fill="#d3e4fe" stroke="#434655" strokeWidth="2" />
      <rect x="22" y="26" width="36" height="16" rx="2" fill="#2563eb" />
      <rect x="22" y="48" width="14" height="5" rx="1.5" fill="#434655" />
    </>
  ),
  webcam: (
    <>
      <circle cx="40" cy="30" r="17" fill="#213145" />
      <circle cx="40" cy="30" r="10" fill="#0b1c30" stroke="#2563eb" strokeWidth="3" />
      <circle cx="40" cy="30" r="3" fill="#b4c5ff" />
      <path d="M32 64h16l-3-14H35z" fill="#434655" />
    </>
  ),
  headset: (
    <>
      <path d="M18 46V38a22 22 0 0144 0v8" fill="none" stroke="#213145" strokeWidth="5" strokeLinecap="round" />
      <rect x="12" y="42" width="12" height="20" rx="5" fill="#2563eb" />
      <rect x="56" y="42" width="12" height="20" rx="5" fill="#2563eb" />
    </>
  ),
  box: (
    <>
      <path d="M40 14l24 12v28L40 66 16 54V26z" fill="#e5eeff" stroke="#434655" strokeWidth="2" strokeLinejoin="round" />
      <path d="M16 26l24 12 24-12M40 38v28" fill="none" stroke="#434655" strokeWidth="2" />
    </>
  ),
  cooling: (
    <>
      <path d="M10 56l8-34h44l8 34z" fill="#e5eeff" stroke="#434655" strokeWidth="2" />
      <circle cx="40" cy="42" r="12" fill="#fff" stroke="#434655" strokeWidth="2" />
      <path d="M40 42l0-9M40 42l8 4M40 42l-8 4" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
};

const TAGS = { mouse: 'MOUSE', keyboard: 'KEYBD', hub: 'HUB', router: 'ROUTER', cable: 'CABLE', ssd: 'SSD', webcam: 'CAM', headset: 'AUDIO', cooling: 'COOLER', box: null };

/** Shows the real product photo when `src` loads; otherwise the built-in illustration. */
export default function ProductThumb({ kind = 'mouse', size = 64, tag, outOfStock = false, className, rounded = 'rounded-lg', src, fit = 'cover' }) {
  const [failed, setFailed] = useState(false);
  const label = outOfStock ? 'OOS' : tag === false ? null : tag === undefined ? TAGS[kind] : tag;
  const showPhoto = src && !failed;
  return (
    <div
      className={classNames('relative shrink-0 overflow-hidden border border-outline-variant/40 bg-surface-container-low', rounded, className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${kind} product illustration`}
    >
      {showPhoto ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={classNames('h-full w-full bg-white', fit === 'contain' ? 'object-contain' : 'object-cover', outOfStock && 'opacity-40 grayscale')}
        />
      ) : (
        <svg viewBox="0 0 80 80" width="100%" height="100%" className={outOfStock ? 'opacity-40 grayscale' : undefined}>
          {ART[kind] || ART.box}
        </svg>
      )}
      {label && (
        <span
          className={classNames(
            'absolute bottom-0 right-0 rounded-tl px-1 font-label-sm text-[8px] font-bold leading-[13px] text-white',
            outOfStock ? 'bg-error' : 'bg-on-primary-fixed-variant',
          )}
        >
          {label}
        </span>
      )}
    </div>
  );
}

export const productKinds = Object.keys(ART);
