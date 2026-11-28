import { Settings } from 'lucide-react';
import { Link, NavLink } from 'react-router';

import { Button } from '@/components/ui/button';
import { APP_NAME } from '@/config/app';
import { cn } from '@/lib/utils';

import { LogoMark } from './Logo';
import { NAV_ITEMS } from './navItems';
import { ThemeMenu } from './ThemeMenu';

export function Header() {
  return (
    <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 md:gap-4 md:px-6">
        <Link
          to="/"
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
              to={to}
              end={isEnd}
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

        <div className="flex-1" />

        <ThemeMenu />
        <Button asChild variant="ghost" size="icon">
          <Link to="/settings" aria-label="Settings">
            <Settings aria-hidden className="size-5" />
          </Link>
        </Button>
      </div>
    </header>
  );
}
