import { lazy, Suspense, useState } from 'react';

import {
  CHART_METRIC_LABELS,
  CHART_METRICS,
  type ChartMetric,
} from '@/components/charts/chartData';
import { SectionErrorBoundary } from '@/components/common/SectionErrorBoundary';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { FORECAST_VIEWS, usePreferences, type ForecastView } from '@/store/preferences';
import type { EnsembleSummary, Forecast } from '@/types/domain';

import { DailyForecast } from './DailyForecast';
import { HourlyForecast } from './HourlyForecast';

// Recharts is the largest dependency; load it after the rest of the dashboard.
const ForecastChart = lazy(() =>
  import('@/components/charts/ForecastChart').then((module) => ({ default: module.ForecastChart })),
);

const isForecastView = (value: string): value is ForecastView =>
  (FORECAST_VIEWS as readonly string[]).includes(value);
const isChartMetric = (value: string): value is ChartMetric =>
  (CHART_METRICS as readonly string[]).includes(value);

interface ForecastSectionProps {
  forecast: Forecast;
  ensemble: EnsembleSummary | null;
  now: number;
}

export function ForecastSection({ forecast, ensemble, now }: ForecastSectionProps) {
  const view = usePreferences((state) => state.forecastView);
  const setView = usePreferences((state) => state.setForecastView);
  const [metric, setMetric] = useState<ChartMetric>('temperature');
  const { timezone, timezoneAbbreviation } = forecast.meta;

  return (
    <Card>
      <Tabs
        value={view}
        onValueChange={(value) => isForecastView(value) && setView(value)}
        className="gap-0"
      >
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Forecast</CardTitle>
          <CardDescription>
            Predictions, not guarantees. Times are local to this location (
            {timezoneAbbreviation || timezone}).
          </CardDescription>
          <CardAction>
            <TabsList>
              <TabsTrigger value="hourly">Hourly</TabsTrigger>
              <TabsTrigger value="daily">7 days</TabsTrigger>
            </TabsList>
          </CardAction>
        </CardHeader>
        <CardContent className="mt-4 flex flex-col gap-6">
          <SectionErrorBoundary name="The forecast list" resetKey={forecast.meta.fetchedAt}>
            <TabsContent value="hourly">
              <HourlyForecast forecast={forecast} now={now} />
            </TabsContent>
            <TabsContent value="daily">
              <DailyForecast forecast={forecast} now={now} />
            </TabsContent>
          </SectionErrorBoundary>

          <section aria-labelledby="chart-heading" className="flex flex-col gap-3 border-t pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="chart-heading" className="text-sm font-semibold">
                {view === 'hourly' ? 'Next 48 hours' : 'Next 7 days'}
              </h2>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                spacing={0}
                value={metric}
                aria-label="Chart variable"
                onValueChange={(value) => isChartMetric(value) && setMetric(value)}
              >
                {CHART_METRICS.map((item) => (
                  <ToggleGroupItem
                    key={item}
                    value={item}
                    className="px-2.5 data-[state=on]:bg-primary/12 data-[state=on]:font-semibold data-[state=on]:text-primary"
                  >
                    {CHART_METRIC_LABELS[item]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <SectionErrorBoundary
              name="The chart"
              resetKey={`${forecast.meta.fetchedAt}-${view}-${metric}`}
            >
              <Suspense fallback={<Skeleton className="h-60 w-full md:h-72" />}>
                <ForecastChart
                  forecast={forecast}
                  ensemble={ensemble}
                  view={view}
                  metric={metric}
                  now={now}
                />
              </Suspense>
            </SectionErrorBoundary>
          </section>
        </CardContent>
      </Tabs>
    </Card>
  );
}

export function ForecastSectionSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Loading forecast">
      <CardContent className="flex flex-col gap-4">
        <Skeleton className="h-6 w-32" />
        <div className="flex gap-2 overflow-hidden">
          {Array.from({ length: 10 }, (_, index) => (
            <Skeleton key={index} className="h-32 w-[4.25rem] shrink-0 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </CardContent>
    </Card>
  );
}
