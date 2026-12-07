import { useLocation, Link } from 'react-router-dom';
import { Hammer } from 'lucide-react';
import { navSections } from '../data/navigation';

/** Placeholder for navigation targets that are not part of the first three pages. */
export default function ComingSoon() {
  const { pathname } = useLocation();
  const item = navSections.flatMap((s) => s.items).find((i) => i.path === pathname);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-20 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-fixed text-primary">
        <Hammer size={22} />
      </span>
      <h2 className="font-headline-lg text-headline-lg text-on-surface">{item?.label || 'Page'}</h2>
      <p className="text-body-sm text-on-surface-variant">
        This page is planned for a later iteration. The first release covers the Dashboard, Supplier Catalog and Product Details.
      </p>
      <Link to="/" className="rounded-lg bg-primary px-3.5 py-2 font-label-sm text-label-md font-semibold text-on-primary hover:bg-on-primary-fixed-variant">
        Back to Dashboard
      </Link>
    </div>
  );
}
