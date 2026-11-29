import { ChevronDown, Droplet } from 'lucide-react';
import { Fragment, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useFormatters } from '@/hooks/useFormatters';
import { cn } from '@/lib/utils';
import type { Forecast } from '@/types/domain';
import { joinValue } from '@/utils/format';
import { upcomingHours } from '@/utils/forecast';
import { formatHour, formatWeekday, localDateKey } from '@/utils/time';
import { describeWeatherCode } from '@/utils/weatherCodes';
import { compassPoint } from '@/utils/wind';

import { Unavailable } from './Unavailable';
import { WeatherIcon } from './WeatherIcon';
import { WindArrow } from './WindArrow';

const HOURS_SHOWN = 48;

interface HourlyForecastProps {
  forecast: Forecast;
  now: number;
}

export function HourlyForecast({ forecast, now }: HourlyForecastProps) {
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const format = useFormatters();
  const { timezone } = forecast.meta;
  const hours = upcomingHours(forecast.hourly, now, HOURS_SHOWN);

  if (hours.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No hourly forecast is available for the coming hours.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Focusable so keyboard users can scroll the strip with the arrow keys. */}
      <ol
        aria-label={`Next ${hours.length} hours`}
        tabIndex={0}
        className="-mx-1 flex snap-x snap-mandatory gap-1.5 overflow-x-auto rounded-xl px-1 pb-2 outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-ring"
      >
        {hours.map((hour, index) => {
          const previous = hours[index - 1];
          const isNewDay =
            previous !== undefined &&
            localDateKey(previous.time, timezone) !== localDateKey(hour.time, timezone);
          const temperature = format.temperature(hour.temperature);
          const wind = format.windSpeed(hour.windSpeed);
          return (
            <li
              key={hour.time}
              className={cn(
                'flex w-[4.25rem] shrink-0 snap-start flex-col items-center gap-1 rounded-xl px-1 py-2 text-center',
                index === 0 ? 'bg-primary/10 ring-1 ring-primary/30' : 'bg-muted/50',
                isNewDay && 'ml-2',
              )}
            >
              <span className="text-xs font-medium text-muted-foreground">
                {index === 0
                  ? 'Now'
                  : isNewDay
                    ? formatWeekday(hour.time, timezone)
                    : formatHour(hour.time, timezone)}
              </span>
              <WeatherIcon code={hour.weatherCode} isDay={hour.isDay} className="size-9" />
              <span className="font-semibold tabular-nums">
                {temperature ? joinValue(temperature) : <Unavailable short="–" />}
              </span>
              <span className="flex items-center gap-0.5 text-[11px] text-foreground tabular-nums">
                {/* The data colour tints the icon only; small text needs body-text contrast. */}
                <Droplet
                  aria-hidden
                  className="size-3"
                  style={{ color: 'var(--wx-precip-probability)' }}
                />
                {hour.precipitationProbability !== null
                  ? `${Math.round(hour.precipitationProbability)}%`
                  : '–'}
                <span className="sr-only">chance of precipitation</span>
              </span>
              <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground tabular-nums">
                {hour.windDirection !== null ? (
                  <WindArrow degrees={hour.windDirection} className="size-3" />
                ) : null}
                {wind ? wind.value : '–'}
                <span className="sr-only">{wind ? wind.unit : 'wind not available'}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <div>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={isDetailsOpen}
          aria-controls="hourly-details"
          onClick={() => setIsDetailsOpen((open) => !open)}
        >
          <ChevronDown
            aria-hidden
            className={cn('transition-transform', isDetailsOpen && 'rotate-180')}
          />
          {isDetailsOpen ? 'Hide hourly details' : 'Show all hourly details'}
        </Button>
      </div>

      {isDetailsOpen ? <HourlyTable id="hourly-details" forecast={forecast} now={now} /> : null}
    </div>
  );
}

function HourlyTable({ id, forecast, now }: HourlyForecastProps & { id: string }) {
  const format = useFormatters();
  const { timezone } = forecast.meta;
  const hours = upcomingHours(forecast.hourly, now, HOURS_SHOWN);
  const cell = (value: ReturnType<typeof format.temperature>) =>
    value ? joinValue(value) : <Unavailable short="–" />;

  return (
    <div
      id={id}
      role="region"
      aria-label="Hourly forecast details"
      tabIndex={0}
      className="max-h-[28rem] overflow-auto rounded-xl border outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <table className="w-full min-w-[52rem] text-sm tabular-nums">
        <caption className="sr-only">
          Hourly forecast details for the next {hours.length} hours
        </caption>
        <thead className="sticky top-0 z-10 bg-card text-xs text-muted-foreground">
          <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:text-left [&>th]:font-medium">
            <th scope="col" className="sticky left-0 bg-card">
              Time
            </th>
            <th scope="col">Conditions</th>
            <th scope="col">Temp</th>
            <th scope="col">Feels like</th>
            <th scope="col">Precip. chance</th>
            <th scope="col">Precip.</th>
            <th scope="col">Humidity</th>
            <th scope="col">Wind</th>
            <th scope="col">Gusts</th>
            <th scope="col">Clouds</th>
            <th scope="col">UV</th>
          </tr>
        </thead>
        <tbody>
          {hours.map((hour, index) => {
            const previous = hours[index - 1];
            const isNewDay =
              previous === undefined ||
              localDateKey(previous.time, timezone) !== localDateKey(hour.time, timezone);
            return (
              <Fragment key={hour.time}>
                {isNewDay ? (
                  <tr className="bg-muted/60">
                    <th
                      scope="rowgroup"
                      colSpan={11}
                      className="sticky left-0 px-3 py-1 text-left text-xs font-semibold"
                    >
                      {formatWeekday(hour.time, timezone)}
                    </th>
                  </tr>
                ) : null}
                <tr className="border-t [&>td]:px-3 [&>td]:py-1.5">
                  <th scope="row" className="sticky left-0 bg-card px-3 text-left font-medium">
                    {formatHour(hour.time, timezone)}
                  </th>
                  <td className="whitespace-nowrap">
                    {describeWeatherCode(hour.weatherCode, hour.isDay).label}
                  </td>
                  <td>{cell(format.temperature(hour.temperature))}</td>
                  <td>{cell(format.temperature(hour.apparentTemperature))}</td>
                  <td>{cell(format.percent(hour.precipitationProbability))}</td>
                  <td>{cell(format.precipitation(hour.precipitation))}</td>
                  <td>{cell(format.percent(hour.relativeHumidity))}</td>
                  <td className="whitespace-nowrap">
                    {hour.windDirection !== null ? `${compassPoint(hour.windDirection)} ` : ''}
                    {cell(format.windSpeed(hour.windSpeed))}
                  </td>
                  <td>{cell(format.windSpeed(hour.windGusts))}</td>
                  <td>{cell(format.percent(hour.cloudCover))}</td>
                  <td>{cell(format.uvIndex(hour.uvIndex))}</td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
