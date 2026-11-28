import { Settings } from 'lucide-react';
import { Link, NavLink, useSearchParams } from 'react-router';

import { CurrentLocationButton } from '@/components/search/CurrentLocationButton';
import { LocationSearch } from '@/components/search/LocationSearch';
import { Button } from '@/components/ui/button';
import { APP_NAME } from '@/config/app';
import { prefetchMapPage } from '@/hooks/useMapModelRun';
import { cn } from '@/lib/utils';
import { pickLocationSearch } from '@/utils/locationParams';

import { LogoMark } from './Logo';
import { NAV_ITEMS } from './navItems';
import { ThemeMenu } from './ThemeMenu';

export function Header() {
  const [searchParams] = useSearchParams();
  const locationSearch = pickLocationSearch(searchParams);

  return (
    <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 md:gap-4 md:px-6">
        <Link
          to={{ pathname: '/', search: locationSearch }}
          className="flex items-center gap-2 rounded-lg pr-2"
          aria-label={`${APP_NAME} home`}
        >
          <LogoMark />
          <span className="hidden text-base font-semibold tracking-tight sm:inline">
            {APP_NAME}
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.filter((item) => item.to !== '/settings').map(({ to, label, isEnd }) => (
            <NavLink
              key={to}
              to={{ pathname: to, search: locationSearch }}
              end={isEnd}
              onPointerEnter={to === '/map' ? prefetchMapPage : undefined}
              onFocus={to === '/map' ? prefetchMapPage : undefined}
              className={({ isActive }) =>
                cn(
                  'rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
                  isActive && 'bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary',
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="flex flex-1 items-center justify-end gap-1 md:justify-center">
          <LocationSearch className="lg:w-full lg:max-w-sm lg:justify-start" />
          <CurrentLocationButton />
        </div>

        <ThemeMenu />
        <Button asChild variant="ghost" size="icon">
          <Link to={{ pathname: '/settings', search: locationSearch }} aria-label="Settings">
            <Settings aria-hidden className="size-5" />
          </Link>
        </Button>
      </div>
    </header>
  );
}
