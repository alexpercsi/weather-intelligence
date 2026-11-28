import { createBrowserRouter } from 'react-router';

import { AppLayout } from '@/components/layout/AppLayout';
import { PageLoading } from '@/components/common/PageLoading';
import { DashboardPage } from '@/pages/Dashboard';
import { NotFoundPage } from '@/pages/NotFound';
import { RouteErrorPage } from '@/pages/RouteError';
import { SettingsPage } from '@/pages/Settings';

export interface RouteHandle {
  /** Render the page edge to edge (no max-width container, no footer), e.g. the map. */
  isFullBleed?: boolean;
}

export const router = createBrowserRouter([
  {
    path: '/',
    Component: AppLayout,
    ErrorBoundary: RouteErrorPage,
    HydrateFallback: PageLoading,
    children: [
      { index: true, Component: DashboardPage },
      {
        path: 'map',
        handle: { isFullBleed: true } satisfies RouteHandle,
        // MapLibre and the weather layer plugin are large; load them only on the map page.
        lazy: async () => {
          const { WeatherMapPage } = await import('@/pages/WeatherMap');
          return { Component: WeatherMapPage };
        },
      },
      { path: 'settings', Component: SettingsPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);
