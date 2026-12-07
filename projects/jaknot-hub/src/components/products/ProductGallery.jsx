import { useState } from 'react';
import { Camera, Cpu, Check, Star } from 'lucide-react';
import ProductThumb from '../common/ProductThumb';
import Card from '../common/Card';
import { classNames } from '../../utils/format';
import { effectiveImages, MAX_TIKTOK_IMAGES } from '../../utils/images';
import { useToast } from '../common/Toast';
import { api } from '../../services/apiClient';

const VIEWS = [
  { label: 'Studio Overview', bg: 'bg-surface-container-low' },
  { label: 'Close-up Detail', bg: 'bg-primary-fixed/50' },
  { label: 'Spec Infographic', bg: 'bg-tertiary-fixed/30' },
  { label: 'In Use', bg: 'bg-secondary-container/60' },
];

/** Illustrated gallery (the real supplier photos are not loaded in demo mode). */
export default function ProductGallery({ product, supplierId }) {
  const [active, setActive] = useState(0);
  const view = VIEWS[active];
  if (product.live) return <LiveGallery product={product} supplierId={supplierId} active={active} setActive={setActive} />;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Cpu size={17} className="text-primary" />
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Media &amp; Hardware Spec</h2>
        </div>
        <span className="font-label-sm text-[11px] text-on-surface-variant">ID: {supplierId}</span>
      </div>

      <div className={classNames('relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-lg border border-outline-variant/40', view.bg)}>
        <ProductThumb kind={product.kind} size={170} tag={false} outOfStock={product.stock <= 0} className="!border-0 !bg-transparent" rounded="rounded-none" />
        <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-inverse-surface/85 px-2 py-1 font-label-sm text-[10px] text-inverse-on-surface">
          <Camera size={11} /> Photo {active + 1} of {VIEWS.length}: {view.label}
        </span>
        <span className="absolute right-2 top-2 rounded bg-amber-100 px-1.5 py-0.5 font-label-sm text-[9px] font-semibold uppercase text-amber-700">Demo illustration</span>
      </div>

      <div className="grid grid-cols-4 gap-2" role="tablist" aria-label="Product photos">
        {VIEWS.map((v, i) => (
          <button
            key={v.label}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-label={`Show photo ${i + 1}: ${v.label}`}
            onClick={() => setActive(i)}
            className={classNames(
              'flex aspect-square items-center justify-center overflow-hidden rounded-lg border-2 transition-colors',
              v.bg,
              i === active ? 'border-primary-container' : 'border-transparent hover:border-outline-variant',
            )}
          >
            <ProductThumb kind={product.kind} size={52} tag={false} className="!border-0 !bg-transparent" rounded="rounded-none" />
          </button>
        ))}
      </div>
    </Card>
  );
}

/** Real supplier photos. The owner chooses which ones to use (and the main one); the choice is saved on the server. */
function LiveGallery({ product, supplierId, active, setActive }) {
  const toast = useToast();
  const all = product.allImages?.length ? product.allImages : product.images || [];
  const [prefs, setPrefs] = useState(product.imagePrefs || { hidden: [], main: null });
  const [busy, setBusy] = useState(false);
  const used = effectiveImages(all, prefs);
  const current = all[Math.min(active, Math.max(all.length - 1, 0))];

  const save = async (next) => {
    const before = prefs;
    setPrefs(next);
    setBusy(true);
    try {
      const r = await api.setImages(product.id, next);
      setPrefs(r.imagePrefs);
    } catch (e) {
      setPrefs(before);
      toast.show({ tone: 'error', title: 'Could not save the photo choice', body: e.message });
    } finally {
      setBusy(false);
    }
  };
  const toggle = (url) => {
    const hidden = prefs.hidden.includes(url) ? prefs.hidden.filter((u) => u !== url) : [...prefs.hidden, url];
    if (hidden.length >= all.length) { toast.show({ tone: 'info', title: 'Keep at least one photo', body: 'A product needs a main photo to be exported.' }); return; }
    save({ hidden, main: hidden.includes(prefs.main) ? null : prefs.main });
  };
  const makeMain = (url) => save({ hidden: prefs.hidden.filter((u) => u !== url), main: url });
  const isHidden = (u) => prefs.hidden.includes(u);
  const isMain = (u) => used[0] === u;

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Cpu size={17} className="text-primary" />
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Media &amp; Hardware Spec</h2>
        </div>
        <span className="font-label-sm text-[11px] text-on-surface-variant">SKU: {supplierId}</span>
      </div>
      <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-lg border border-outline-variant/40 bg-white">
        <ProductThumb kind={product.kind} size={220} tag={false} src={current} fit="contain" outOfStock={product.availability === 'out_of_stock'} className={classNames('!border-0 !bg-transparent', current && isHidden(current) && 'opacity-40')} rounded="rounded-none" />
        {current && isMain(current) && <span className="absolute left-2 top-2 rounded bg-primary-container px-1.5 py-0.5 font-label-sm text-[10px] font-semibold text-on-primary">Main photo</span>}
        {current && isHidden(current) && <span className="absolute left-2 top-2 rounded bg-inverse-surface/85 px-1.5 py-0.5 font-label-sm text-[10px] font-semibold text-inverse-on-surface">Not used</span>}
      </div>
      <p className="font-label-sm text-[11px] text-on-surface-variant">
        {all.length
          ? `${used.length} of ${all.length} supplier photo${all.length > 1 ? 's' : ''} will be exported${used.length > MAX_TIKTOK_IMAGES ? ` (TikTok takes ${MAX_TIKTOK_IMAGES}, so only the first ${MAX_TIKTOK_IMAGES} are used)` : ''}. Untick photos of other models; use the star to choose the main photo.`
          : 'No supplier photo was imported for this product.'}
      </p>
      {all.length > 1 && (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {all.map((src, i) => (
            <div key={src} className={classNames('relative overflow-hidden rounded-lg border-2', i === active ? 'border-primary-container' : 'border-transparent hover:border-outline-variant')}>
              <button type="button" aria-label={`Show photo ${i + 1}`} onClick={() => setActive(i)} className="block w-full">
                <ProductThumb kind={product.kind} size={72} tag={false} src={src} className={classNames('!border-0', isHidden(src) && 'opacity-35')} rounded="rounded-none" />
              </button>
              <button type="button" disabled={busy} aria-pressed={!isHidden(src)} aria-label={isHidden(src) ? `Use photo ${i + 1}` : `Do not use photo ${i + 1}`} onClick={() => toggle(src)}
                className={classNames('absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded border', isHidden(src) ? 'border-outline bg-white text-transparent' : 'border-primary-container bg-primary-container text-on-primary')}>
                <Check size={13} />
              </button>
              <button type="button" disabled={busy} aria-label={`Make photo ${i + 1} the main photo`} onClick={() => makeMain(src)}
                className={classNames('absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded bg-white/90', isMain(src) ? 'text-amber-500' : 'text-outline hover:text-amber-500')}>
                <Star size={13} fill={isMain(src) ? 'currentColor' : 'none'} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
