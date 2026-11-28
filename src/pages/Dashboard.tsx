import { MapPin } from 'lucide-react';

import { EmptyState } from '@/components/common/EmptyState';

export function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">Dashboard</h1>
      <EmptyState
        icon={MapPin}
        title="No location selected"
        description="Search for a city or use your current location to see the forecast."
      />
    </div>
  );
}
