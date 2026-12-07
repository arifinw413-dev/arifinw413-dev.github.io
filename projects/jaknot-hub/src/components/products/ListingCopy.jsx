import { useMemo, useState } from 'react';
import { FileText, Copy } from 'lucide-react';
import Card from '../common/Card';
import Segmented from '../common/Segmented';
import Button from '../common/Button';
import { useToast } from '../common/Toast';
import { buildListingCopy } from '../../utils/listingCopy';
import { copyText } from '../../utils/clipboard';

const TABS = [
  { value: 'shopee', label: 'Shopee Optimized' },
  { value: 'original', label: 'Original Supplier' },
  { value: 'tags', label: 'SEO Tags' },
];

export default function ListingCopy({ product }) {
  const [tab, setTab] = useState('shopee');
  const toast = useToast();
  const copy = useMemo(() => buildListingCopy(product), [product]);

  const current = tab === 'tags' ? copy.tags.join(' ') : copy[tab];
  const onCopy = async () => {
    const ok = await copyText(current);
    toast.show({ tone: ok ? 'success' : 'error', title: ok ? 'Copied to clipboard' : 'Copy failed' });
  };

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <FileText size={17} className="text-primary" />
          <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Copywriting &amp; SEO</h2>
        </div>
        <Button size="xs" variant="softPrimary" icon={Copy} onClick={onCopy}>1-Click Copy</Button>
      </div>
      <Segmented options={TABS} value={tab} onChange={setTab} size="sm" className="w-full [&>button]:flex-1" ariaLabel="Listing copy" />

      {tab === 'tags' ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {copy.tags.map((t) => (
              <span key={t} className="rounded bg-primary-fixed px-2 py-0.5 font-label-sm text-[11px] text-on-primary-fixed-variant">{t}</span>
            ))}
          </div>
          {copy.keywords.length > 0 && (
            <div>
              <h3 className="mb-1 font-label-sm text-[10px] font-semibold uppercase text-on-surface-variant">Shopee High-Rank Keywords (sample data)</h3>
              <ul className="space-y-1">
                {copy.keywords.map(([kw, score]) => (
                  <li key={kw} className="flex items-center justify-between rounded bg-surface-container-low px-2.5 py-1.5 text-body-sm">
                    <span>{kw}</span>
                    <span className="font-currency-tabular text-[11px] text-tertiary">Score: {score}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-surface-container-low p-3 font-body-sm text-[13px] leading-5 text-on-surface">
          {current}
        </pre>
      )}
    </Card>
  );
}
