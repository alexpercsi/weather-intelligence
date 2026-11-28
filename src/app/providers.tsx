import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import type { ReactNode } from 'react';

import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

import { persistOptions, queryClient } from './queryClient';
import { ThemeController } from './ThemeController';

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <TooltipProvider delayDuration={300}>
        <ThemeController />
        {children}
        <Toaster position="top-center" richColors closeButton />
      </TooltipProvider>
    </PersistQueryClientProvider>
  );
}
