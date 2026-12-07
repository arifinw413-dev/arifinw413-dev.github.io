import { NavLink } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Icon from '../common/Icon';
import { mobileTabs } from '../../data/navigation';
import { classNames } from '../../utils/format';

/** Bottom tab bar for phones (matches the Stitch mobile reference). */
export default function MobileNav({ onOpenMenu }) {
  const base = 'flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors';
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-outline-variant/50 bg-surface-container-lowest/95 backdrop-blur-xl pb-safe md:hidden"
    >
      {mobileTabs.map((tab) => (
        <NavLink
          key={tab.path}
          to={tab.path}
          end={tab.path === '/'}
          className={({ isActive }) => classNames(base, isActive ? 'text-primary' : 'text-on-surface-variant')}
        >
          <Icon name={tab.icon} size={20} />
          {tab.label}
        </NavLink>
      ))}
      <button type="button" onClick={onOpenMenu} className={classNames(base, 'text-on-surface-variant')}>
        <Menu size={20} />
        More
      </button>
    </nav>
  );
}
