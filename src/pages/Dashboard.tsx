import { LocateFixed, MapPin, Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';

import { EmptyState } from '@/components/common/EmptyState';
import { PageTitle } from '@/components/common/PageTitle';
import { InsightsSection } from '@/components/insights/InsightsSection';
import { SectionError } from '@/components/common/SectionError';
import { SectionErrorBoundary } from '@/components/common/SectionErrorBoundary';
import { Button } from '@/components/ui/button';
import {
  CurrentWeatherCard,
  CurrentWeatherCardSkeleton,
} from '@/components/weather/CurrentWeatherCard';
import { ForecastSection, ForecastSectionSkeleton } from '@/components/weather/ForecastSection';
import { MetricsGrid, MetricsGridSkeleton } from '@/components/weather/MetricsGrid';
import { useCurrentPosition } from '@/hooks/useCurrentPosition';
import { useEnsemble } from '@/hooks/useEnsemble';
import { useForecast } from '@/hooks/useForecast';
import { useNow } from '@/hooks/useNow';
import { useSelectedLocation } from '@/hooks/useSelectedLocation';
import { useSearchDialog } from '@/store/searchDialog';

/** Data older than this without a successful refresh is flagged as stale. */
const STALE_AFTER_MS = 60 * 60_000;

function NoLocation() {
  const openSearch = useSearchDialog((state) => state.open);
  const { selectLocation } = useSelectedLocation();
  const { isLocating, locate } = useCurrentPosition();

  const useMyLocation = async () => {
    try {
      const { latitude, longitude } = await locate();
      selectLocation({ latitude, longitude, name: '', source: 'device' });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not get your location.');
    }
  };

  return (
    <EmptyState
      icon={MapPin}
      title="Choose a location"
      description="Search for a city or place, or use your current location to see its forecast."
      action={
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button onClick={openSearch}>
            <Search aria-hidden />
            Search places
          </Button>
          <Button variant="outline" onClick={useMyLocation} disabled={isLocating}>
            <LocateFixed aria-hidden />
            {isLocating ? 'Locating…' : 'Use my location'}
          </Button>
        </div>
      }
    />
  );
}

export function DashboardPage() {
  const now = useNow();
  const { location, isResolvingName } = useSelectedLocation();
  const forecastQuery = useForecast(location);
  const ensembleQuery = useEnsemble(location, forecastQuery.data !== undefined);
  const ensemble = ensembleQuery.data ?? null;
  const title = location
    ? `${isResolvingName ? 'Finding place' : location.name} weather`
    : undefined;
  const page = (content: ReactNode) => (
    <>
      <PageTitle title={title} />
      {content}
    </>
  );

  if (!location) {
    return page(
      <div className="flex flex-col gap-6">
        <h1 className="sr-only">Dashboard</h1>
        <NoLocation />
      </div>,
    );
  }

  const { data: forecast, error, isPending, isFetching, refetch } = forecastQuery;

  if (isPending) {
    return page(
      <div className="flex flex-col gap-4" aria-live="polite">
        <span className="sr-only">Loading the forecast for {location.name}</span>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <CurrentWeatherCardSkeleton />
          <MetricsGridSkeleton />
        </div>
        <ForecastSectionSkeleton />
      </div>,
    );
  }

  if (!forecast) {
    return page(
      <SectionError
        error={error}
        subject="The forecast service"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />,
    );
  }

  // Showing cached data: either the last refresh failed, or it is old and not being refreshed.
  const isStale =
    forecastQuery.isRefetchError || (now - forecast.meta.fetchedAt > STALE_AFTER_MS && !isFetching);

  return page(
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <SectionErrorBoundary name="Current weather" resetKey={location.id}>
          <CurrentWeatherCard
            location={location}
            forecast={forecast}
            now={now}
            isStale={isStale}
            isResolvingName={isResolvingName}
          />
        </SectionErrorBoundary>
        <SectionErrorBoundary name="Weather details" resetKey={location.id}>
          <MetricsGrid forecast={forecast} now={now} />
        </SectionErrorBoundary>
      </div>
      <SectionErrorBoundary name="Weather insights" resetKey={location.id}>
        <InsightsSection
          forecast={forecast}
          ensemble={ensemble}
          isEnsembleLoading={ensembleQuery.isPending && ensembleQuery.fetchStatus !== 'idle'}
          now={now}
        />
      </SectionErrorBoundary>
      <SectionErrorBoundary name="The forecast" resetKey={location.id}>
        <ForecastSection forecast={forecast} ensemble={ensemble} now={now} />
      </SectionErrorBoundary>
    </div>,
  );
}
