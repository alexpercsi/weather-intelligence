import { Map as MapIcon } from 'lucide-react';

import { EmptyState } from '@/components/common/EmptyState';

export function WeatherMapPage() {
  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <h1 className="sr-only">Weather map</h1>
      <EmptyState
        icon={MapIcon}
        title="Weather map"
        description="Temperature, wind and humidity layers will appear here."
        className="w-full max-w-xl"
      />
    </div>
  );
}
