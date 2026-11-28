import { Droplets, Eye, Gauge, Sun, Umbrella, Wind, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useFormatters } from '@/hooks/useFormatters';
import type { Forecast } from '@/types/domain';
import { joinValue, uvCategory, type FormattedValue } from '@/utils/format';
import { currentHour, currentHourIndex } from '@/utils/forecast';
import { compassPoint } from '@/utils/wind';

import { Unavailable } from './Unavailable';
import { WindArrow } from './WindArrow';

interface MetricTileProps {
  icon: LucideIcon;
  /** CSS colour (a --wx-* variable) for the icon. */
  color: string;
  label: string;
  value: FormattedValue | null;
  children?: ReactNode;
}

function MetricTile({ icon: Icon, color, label, value, children }: MetricTileProps) {
  return (
    <Card size="sm" className="gap-2">
      <CardContent className="flex flex-col gap-1.5">
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <Icon aria-hidden className="size-4" style={{ color }} />
          {label}
        </p>
        <p className="text-2xl font-semibold tabular-nums">
          {value ? joinValue(value) : <Unavailable className="text-sm" />}
        </p>
        {children ? <div className="text-xs text-muted-foreground">{children}</div> : null}
      </CardContent>
    </Card>
  );
}

/** Pressure change over the previous 3 hours (model values), as a tendency description. */
function pressureTendency(
  forecast: Forecast,
  now: number,
  formatPressure: (hPa: number | null) => FormattedValue | null,
): string | null {
  const index = currentHourIndex(forecast.hourly, now);
  const nowValue = forecast.hourly[index]?.pressureMsl ?? null;
  const before = forecast.hourly[index - 3]?.pressureMsl ?? null;
  if (index < 3 || nowValue === null || before === null) return null;
  const change = nowValue - before;
  if (Math.abs(change) < 1) return 'Steady over the last 3 h';
  const amount = formatPressure(Math.abs(change));
  return `${change > 0 ? 'Rising' : 'Falling'} ${amount ? joinValue(amount) : ''} in 3 h`;
}

interface MetricsGridProps {
  forecast: Forecast;
  now: number;
}

export function MetricsGrid({ forecast, now }: MetricsGridProps) {
  const format = useFormatters();
  const { current } = forecast;
  const hour = currentHour(forecast, now);

  const windDirection = current?.windDirection ?? null;
  const gusts = format.windSpeed(current?.windGusts ?? null);
  const dewPoint = format.temperature(current?.dewPoint ?? null);
  const uv = current?.uvIndex ?? hour?.uvIndex ?? null;
  const precipitationChance = hour?.precipitationProbability ?? null;
  const precipitationAmount = format.precipitation(hour?.precipitation ?? null);
  const tendency = pressureTendency(forecast, now, format.pressure);

  return (
    <section
      aria-label="Current weather details"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3"
    >
      <MetricTile
        icon={Droplets}
        color="var(--wx-humidity)"
        label="Humidity"
        value={format.percent(current?.relativeHumidity ?? null)}
      >
        {dewPoint ? `Dew point ${joinValue(dewPoint)}` : null}
      </MetricTile>
      <MetricTile
        icon={Wind}
        color="var(--wx-wind)"
        label="Wind"
        value={format.windSpeed(current?.windSpeed ?? null)}
      >
        <span className="flex flex-wrap items-center gap-1">
          {windDirection !== null ? (
            <>
              <WindArrow degrees={windDirection} />
              From {compassPoint(windDirection)} ({Math.round(windDirection)}°)
            </>
          ) : (
            'Direction not available'
          )}
          {gusts ? <span className="basis-full">Gusts {joinValue(gusts)}</span> : null}
        </span>
      </MetricTile>
      <MetricTile
        icon={Gauge}
        color="var(--muted-foreground)"
        label="Pressure"
        value={format.pressure(current?.pressureMsl ?? null)}
      >
        {tendency ?? 'Sea-level pressure'}
      </MetricTile>
      <MetricTile
        icon={Eye}
        color="var(--muted-foreground)"
        label="Visibility"
        value={format.distance(current?.visibility ?? null)}
      >
        {current && current.cloudCover !== null
          ? `Cloud cover ${Math.round(current.cloudCover)}%`
          : null}
      </MetricTile>
      <MetricTile icon={Sun} color="var(--wx-apparent)" label="UV index" value={format.uvIndex(uv)}>
        {uv !== null ? uvCategory(uv) : null}
      </MetricTile>
      <MetricTile
        icon={Umbrella}
        color="var(--wx-precip-probability)"
        label="Precipitation"
        value={format.percent(precipitationChance)}
      >
        {precipitationChance !== null ? 'Chance this hour' : null}
        {precipitationAmount ? ` · ${joinValue(precipitationAmount)} expected` : null}
      </MetricTile>
    </section>
  );
}

export function MetricsGridSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading weather details"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3"
    >
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-24 rounded-2xl" />
      ))}
    </div>
  );
}
