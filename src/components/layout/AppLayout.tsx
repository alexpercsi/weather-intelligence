import { Outlet, useMatches, useNavigation } from 'react-router';

import type { RouteHandle } from '@/app/router';
import { cn } from '@/lib/utils';

import { Footer } from './Footer';
import { Header } from './Header';
import { MobileTabBar } from './MobileTabBar';

function useIsFullBleed(): boolean {
  return useMatches().some((match) => (match.handle as RouteHandle | undefined)?.isFullBleed);
}

export function AppLayout() {
  const navigation = useNavigation();
  const isFullBleed = useIsFullBleed();
  const isNavigating = navigation.state === 'loading';

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <div
        aria-hidden
        className={cn(
          'fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-primary transition-transform duration-500',
          isNavigating ? 'scale-x-75' : 'scale-x-0',
        )}
      />
      <Header />
      <main
        id="main"
        className={cn(
          'flex-1',
          isFullBleed
            ? 'flex flex-col pb-16 md:pb-0'
            : 'mx-auto w-full max-w-7xl px-4 pt-4 md:px-6 md:pt-6',
        )}
      >
        <Outlet />
      </main>
      {isFullBleed ? null : <Footer />}
      <MobileTabBar />
    </div>
  );
}
