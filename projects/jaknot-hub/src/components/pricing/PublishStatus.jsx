import { Loader2, Check, FlaskConical } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import { PUBLISH_STEPS } from '../../services';
import { LISTING_STATUS } from '../../utils/catalog';
import { classNames } from '../../utils/format';

/** Shopee publishing status + progress of the simulated publish. */
export default function PublishStatus({ listing, busy, stepIndex }) {
  const status = LISTING_STATUS[listing] || LISTING_STATUS.not_listed;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">Shopee Publishing</h2>
        <Badge tone={status.tone === 'success' ? 'success' : status.tone === 'warning' || status.tone === 'demo' ? 'demo' : 'neutral'}>{status.label}</Badge>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-800">
        <FlaskConical size={14} className="mt-0.5 shrink-0" />
        <p className="font-label-sm text-[11px] leading-4">
          <span className="font-bold">DEMO MODE.</span> Push Shopee only simulates publishing. No request is sent to Shopee and no real listing is created.
        </p>
      </div>

      {busy === 'publish' && (
        <ol className="flex flex-col gap-1.5" aria-label="Publishing progress">
          {PUBLISH_STEPS.map((label, i) => {
            const done = i < stepIndex;
            const current = i === stepIndex;
            return (
              <li key={label} className={classNames('flex items-center gap-2 text-body-sm', done ? 'text-tertiary' : current ? 'font-medium text-on-surface' : 'text-outline')}>
                {done ? <Check size={14} /> : current ? <Loader2 size={14} className="animate-spin text-primary" /> : <span className="h-3.5 w-3.5 rounded-full border border-outline-variant" />}
                {label}
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
