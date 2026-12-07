import { Rocket, X, Download } from 'lucide-react';
import Button from '../common/Button';

/**
 * Floating bulk-action bar shown while products are selected.
 * With the backend (live): two buttons that build the TikTok Shop / Shopee mass-upload file.
 * Without it (demo): the mock "Import to Shopee" action.
 */
export default function BulkBar({ count, onClear, onImport, importing, onExportTikTok, onExportShopee }) {
  if (!count) return null;
  const live = Boolean(onExportTikTok || onExportShopee);
  return (
    <div className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-xl items-center gap-2 rounded-xl bg-inverse-surface p-2 pl-3 text-inverse-on-surface shadow-[0_20px_25px_-5px_rgba(15,23,42,0.25)] md:bottom-6 md:left-[calc(50%+7.5rem)] md:right-auto md:-translate-x-1/2 md:w-[30rem]" role="region" aria-label="Bulk actions">
      <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary-container px-1.5 font-label-sm text-[11px] font-bold text-white">{count}</span>
      <span className="font-label-sm text-label-sm">selected</span>
      <button type="button" onClick={onClear} aria-label="Clear selection" className="rounded p-1 text-inverse-on-surface/70 hover:text-white">
        <X size={15} />
      </button>
      {live ? (
        <div className="ml-auto flex gap-2">
          {onExportTikTok && <Button icon={Download} onClick={onExportTikTok} className="!bg-white/10 hover:!bg-white/20">TikTok file</Button>}
          {onExportShopee && <Button icon={Download} onClick={onExportShopee} className="!bg-primary-container hover:!bg-primary">Shopee file</Button>}
        </div>
      ) : (
        <Button icon={Rocket} loading={importing} onClick={onImport} className="ml-auto !bg-primary-container hover:!bg-primary">
          Import to Shopee ({count})
        </Button>
      )}
    </div>
  );
}
