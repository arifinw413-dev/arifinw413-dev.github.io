import { NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, FlaskConical } from 'lucide-react';
import Icon from '../common/Icon';
import BrandMark from './BrandMark';
import { navSections } from '../../data/navigation';
import { classNames } from '../../utils/format';
import { useDataSource } from '../../hooks/useDataSource';

/** Shared sidebar body, used by the fixed desktop sidebar and the mobile drawer. */
export default function Sidebar({ collapsed = false, onToggleCollapse, onNavigate, showCollapseToggle = true }) {
  const { isLive } = useDataSource();
  return (
    <div className="flex h-full flex-col bg-surface-container-lowest">
      <div className={classNames('flex h-12 shrink-0 items-center gap-2 border-b border-outline-variant/40', collapsed ? 'justify-center' : 'px-4')}>
        <BrandMark />
        {!collapsed && (
          <span className="font-headline-md text-[16px] font-semibold tracking-tight text-on-surface">JAKNOT HUB</span>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3 no-scrollbar" aria-label="Main navigation">
        {navSections.map((section) => (
          <div key={section.title} className="mb-4">
            {!collapsed ? (
              <p className="px-2 pb-1 font-label-sm text-[10px] font-semibold uppercase tracking-wider text-outline">
                {section.title}
              </p>
            ) : (
              <div className="mx-3 mb-1 h-px bg-outline-variant/40" />
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.path === '/'}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      classNames(
                        'group relative flex items-center gap-2.5 rounded-lg py-2 text-body-sm font-medium transition-colors',
                        collapsed ? 'justify-center px-0' : 'px-2.5',
                        isActive
                          ? 'bg-primary-fixed/70 text-primary'
                          : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="absolute left-0 top-1.5 h-5 w-0.5 rounded-full bg-primary-container" />}
                        <Icon name={item.icon} size={17} />
                        {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                        {!collapsed && !item.ready && (
                          <span className="rounded bg-surface-container px-1 font-label-sm text-[9px] font-semibold uppercase text-outline">Soon</span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-2 border-t border-outline-variant/40 p-2">
        {!collapsed && (
          <div className={classNames('flex items-start gap-2 rounded-lg p-2.5', isLive ? 'bg-tertiary-fixed/30 text-on-tertiary-fixed-variant' : 'bg-amber-50 text-amber-800')}>
            <FlaskConical size={14} className="mt-0.5 shrink-0" />
            <p className="font-label-sm text-[10px] leading-4">
              <span className="font-bold">{isLive ? 'BACKEND ONLINE' : 'DEMO MODE'}</span>
              <br />
              {isLive ? 'Supplier Catalog uses your imported products. Dashboard figures are still mock data. Shopee is not connected.' : 'Mock data. Supplier and Shopee are not connected.'}
            </p>
          </div>
        )}
        {showCollapseToggle && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={classNames(
              'flex w-full items-center gap-2 rounded-lg py-2 text-body-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface',
              collapsed ? 'justify-center' : 'px-2.5',
            )}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            {!collapsed && <span>Collapse</span>}
          </button>
        )}
      </div>
    </div>
  );
}
