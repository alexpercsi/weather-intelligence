import { LayoutDashboard, LoaderCircle, MapPin, X } from 'lucide-react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import { Unavailable } from '@/components/weather/Unavailable';
import { WeatherIcon } from '@/components/weather/WeatherIcon';
import { WindArrow } from '@/components/weather/WindArrow';
import { useForecast } from '@/hooks/useForecast';
import { useFormatters } from '@/hooks/useFormatters';
import { cn } from '@/lib/utils';
import { describeError } from '@/services/http/errors';
import { MAP_MODEL } from '@/services/map/weatherLayers';
import type { GeoLocation, HourlyPoint } from '@/types/domain';
import { formatCoordinates } from '@/utils/coordinates';
import { joinValue } from '@/utils/format';
import { formatDateTime, HOUR_MS } from '@/utils/time';
import { describeWeatherCode } from '@/utils/weatherCodes';
import { compassPoint } from '@/utils/wind';

const LOCAL_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The hourly forecast step covering `time`, if the series reaches that far. */
function hourAt(hourly: readonly HourlyPoint[], time: number): HourlyPoint | null {
  return hourly.find((hour) => hour.time <= time && time < hour.time + HOUR_MS) ?? null;
}

interface PointPanelProps {
  location: GeoLocation;
  isResolvingName: boolean;
  /** Valid time selected on the map's time slider (epoch ms). */
  time: number;
  now: number;
  dashboardSearch: string;
  onClose: () => void;
  className?: string;
}

/** Details for the selected point at the map's selected time, from the same model as the map. */
export function PointPanel({
  location,
  isResolvingName,
  time,
  now,
  dashboardSearch,
  onClose,
  className,
}: PointPanelProps) {
  const format = useFormatters();
  const { data: forecast, error, isPending } = useForecast(location, MAP_MODEL.apiModel);
  const hour = forecast ? hourAt(forecast.hourly, time) : null;
  const detail = [location.region, location.country].filter(Boolean).join(', ');

  const rows: [string, React.ReactNode][] = hour
    ? [
        [
          'Temperature',
          format.temperature(hour.temperature) ? (
            joinValue(format.temperature(hour.temperature)!)
          ) : (
            <Unavailable />
          ),
        ],
        [
          'Wind',
          format.windSpeed(hour.windSpeed) ? (
            <span className="inline-flex items-center gap-1">
              {hour.windDirection !== null ? (
                <WindArrow degrees={hour.windDirection} className="size-3.5" />
              ) : null}
              {joinValue(format.windSpeed(hour.windSpeed)!)}
              {hour.windDirection !== null ? ` from ${compassPoint(hour.windDirection)}` : ''}
            </span>
          ) : (
            <Unavailable />
          ),
        ],
        [
          'Humidity',
          format.percent(hour.relativeHumidity) ? (
            joinValue(format.percent(hour.relativeHumidity)!)
          ) : (
            <Unavailable />
          ),
        ],
      ]
    : [];

  return (
    <section
      aria-label={`Weather at ${location.name}`}
      className={cn(
        'glass flex flex-col gap-2 rounded-xl p-3 shadow-md sm:gap-3 sm:p-4',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate font-semibold">
            {isResolvingName ? 'Finding place name…' : location.name}
          </h2>
          {detail ? <p className="truncate text-xs text-muted-foreground">{detail}</p> : null}
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin aria-hidden className="size-3" />
            {formatCoordinates(location.latitude, location.longitude)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button asChild variant="outline" size="sm">
            <Link to={{ pathname: '/', search: dashboardSearch }}>
              <LayoutDashboard aria-hidden />
              Full forecast
            </Link>
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Close point details" onClick={onClose}>
            <X aria-hidden />
          </Button>
        </div>
      </div>

      {isPending ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
          Loading the forecast for this point…
        </p>
      ) : !forecast ? (
        <p role="alert" className="text-sm text-muted-foreground">
          {describeError(error, 'The forecast service').title}.
        </p>
      ) : !hour ? (
        <p className="text-sm text-muted-foreground">
          The point forecast does not cover the selected time. Move the time slider within the next
          7 days.
        </p>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <WeatherIcon code={hour.weatherCode} isDay={hour.isDay} className="size-9 sm:size-12" />
            <p className="font-medium">{describeWeatherCode(hour.weatherCode, hour.isDay).label}</p>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm tabular-nums">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[11px] text-muted-foreground">
            {time > now ? 'Forecast' : 'Model value'} for{' '}
            {formatDateTime(hour.time, LOCAL_TIME_ZONE)} (your time) · {MAP_MODEL.label} via
            Open-Meteo
          </p>
        </>
      )}
    </section>
  );
}
