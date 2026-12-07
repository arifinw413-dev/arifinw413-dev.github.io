import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getPageNumbers } from '../../utils/catalog';
import { classNames } from '../../utils/format';

export default function Pagination({ page, totalPages, total, pageSize, onPage }) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const btn = 'flex h-8 min-w-8 items-center justify-center rounded-lg px-2 font-label-sm text-label-sm font-medium transition-colors';
  return (
    <nav aria-label="Pagination" className="flex flex-col items-center justify-between gap-2 sm:flex-row">
      <p className="font-label-sm text-label-sm text-on-surface-variant">
        {total === 0 ? 'No results' : `Showing ${from}-${to} of ${total}`} · Page <span className="font-semibold text-on-surface">{page}</span> of {totalPages}
      </p>
      <div className="flex items-center gap-1">
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={classNames(btn, 'text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40')}>
          <ChevronLeft size={15} />
        </button>
        {getPageNumbers(page, totalPages).map((n, i) =>
          n === '...' ? (
            <span key={`gap-${i}`} className="px-1 text-outline">...</span>
          ) : (
            <button
              key={n}
              type="button"
              aria-label={`Page ${n}`}
              aria-current={n === page ? 'page' : undefined}
              onClick={() => onPage(n)}
              className={classNames(btn, n === page ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-low')}
            >
              {n}
            </button>
          ),
        )}
        <button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => onPage(page + 1)} className={classNames(btn, 'text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40')}>
          <ChevronRight size={15} />
        </button>
      </div>
    </nav>
  );
}
