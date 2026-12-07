import { Menu } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import BrandMark from './BrandMark';
import ConnectionIndicators from './ConnectionIndicators';
import NotificationMenu from './NotificationMenu';
import ProfileMenu from './ProfileMenu';
import Badge from '../common/Badge';
import { getPageTitle } from '../../data/navigation';
import { useDataSource } from '../../hooks/useDataSource';

export default function Topbar({ onOpenMenu }) {
  const { pathname } = useLocation();
  const title = getPageTitle(pathname);
  const { isLive } = useDataSource();

  return (
    <header className="sticky top-0 z-40 border-b border-outline-variant/40 bg-surface-container-lowest/90 backdrop-blur-xl pt-safe">
      <div className="flex min-h-[3rem] items-center justify-between gap-3 px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low md:hidden"
          >
            <Menu size={18} />
          </button>
          <div className="flex items-center gap-2 md:hidden">
            <BrandMark size={24} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-headline-md text-[15px] font-semibold tracking-tight text-on-surface md:hidden">JAKNOT HUB</span>
              <span className="inline-flex md:hidden">{isLive ? <Badge tone="success">Live</Badge> : <Badge tone="demo">Demo</Badge>}</span>
            </div>
            <h1 className="truncate text-body-sm text-on-surface-variant md:text-[15px] md:font-semibold md:text-on-surface">{title}</h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <ConnectionIndicators className="hidden items-center gap-2 lg:flex" />
          <span className="hidden md:inline-flex">{isLive ? <Badge tone="success">Backend online</Badge> : <Badge tone="demo">Demo mode</Badge>}</span>
          <NotificationMenu />
          <ProfileMenu />
        </div>
      </div>
      <ConnectionIndicators className="flex items-center gap-2 overflow-x-auto px-4 pb-2 no-scrollbar lg:hidden md:px-6" />
    </header>
  );
}
