import { NavLink, useSearchParams } from 'react-router';

import { prefetchMapPage } from '@/hooks/useMapModelRun';
import { cn } from '@/lib/utils';
import { pickLocationSearch } from '@/utils/locationParams';

import { NAV_ITEMS } from './navItems';

/** Bottom navigation on small screens, where the header nav is hidden. */
export function MobileTabBar() {
  const [searchParams] = useSearchParams();
  const locationSearch = pickLocationSearch(searchParams);

  return (
    <nav
      aria-label="Primary"
      className="glass fixed inset-x-0 bottom-0 z-40 border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-3">
        {NAV_ITEMS.map(({ to, label, icon: Icon, isEnd }) => (
          <li key={to}>
            <NavLink
              to={{ pathname: to, search: locationSearch }}
              end={isEnd}
              onPointerEnter={to === '/map' ? prefetchMapPage : undefined}
              onFocus={to === '/map' ? prefetchMapPage : undefined}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1 py-2 text-xs font-medium text-muted-foreground transition-colors',
                  isActive && 'text-primary',
                )
              }
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
