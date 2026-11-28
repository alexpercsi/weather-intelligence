import type { ReactNode } from 'react';

import { TooltipProvider } from '@/components/ui/tooltip';

import { ThemeController } from './ThemeController';

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <TooltipProvider delayDuration={300}>
      <ThemeController />
      {children}
    </TooltipProvider>
  );
}
