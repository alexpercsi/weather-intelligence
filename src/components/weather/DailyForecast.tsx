import { Droplet, Droplets, Sunrise, Sunset } from 'lucide-react';

import { useFormatters } from '@/hooks/useFormatters';
import type { DailyPoint, Forecast } from '@/types/domain';
import { joinValue } from '@/utils/format';
import { upcomingDays } from '@/utils/forecast';
import { formatDayAndDate, formatTime } from '@/utils/time';
import { describeWeatherCode } from '@/utils/weatherCodes';

import { Unavailable } from './Unavailable';
import { WeatherIcon } from './WeatherIcon';
import { WindArrow } from './WindArrow';

const DAYS_SHOWN = 7;

interface TemperatureRangeBarProps {
  min: number;
  max: number;
  weekMin: number;
  weekMax: number;
}

/** Day's min–max placed on the week's overall temperature range. */
function TemperatureRangeBar({ min, max, weekMin, weekMax }: TemperatureRangeBarProps) {
  const span = Math.max(weekMax - weekMin, 1);
  const left = ((min - weekMin) / span) * 100;
  const width = Math.max(((max - min) / span) * 100, 4);
  return (
    <div aria-hidden className="relative h-1.5 w-full rounded-full bg-muted">
      <div
        className="absolute inset-y-0 rounded-full"
        style={{
          left: `${left}%`,
          width: `${width}%`,
          background: 'linear-gradient(to right, var(--wx-temperature-low), var(--wx-temperature))',
        }}
      />
    </div>
  );
}

function weekRange(days: readonly DailyPoint[]): { weekMin: number; weekMax: number } | null {
  const minima = days.map((day) => day.temperatureMin).filter((value) => value !== null);
  const maxima = days.map((day) => day.temperatureMax).filter((value) => value !== null);
  if (minima.length === 0 || maxima.length === 0) return null;
  return { weekMin: Math.min(...minima), weekMax: Math.max(...maxima) };
}

interface DailyForecastProps {
  forecast: Forecast;
  now: number;
}

export function DailyForecast({ forecast, now }: DailyForecastProps) {
  const format = useFormatters();
  const { timezone } = forecast.meta;
  const days = upcomingDays(forecast.daily, timezone, now, DAYS_SHOWN);
  const range = weekRange(days);

  if (days.length === 0) {
    return <p className="text-sm text-muted-foreground">No daily forecast is available.</p>;
  }

  return (
    <ol aria-label={`${days.length}-day forecast`} className="flex flex-col divide-y">
      {days.map((day, index) => {
        const condition = describeWeatherCode(day.weatherCode, true);
        const min = format.temperature(day.temperatureMin);
        const max = format.temperature(day.temperatureMax);
        const wind = format.windSpeed(day.windSpeedMax);
        const humidity = format.percent(day.relativeHumidityMean);
        return (
          <li
            key={day.date}
            className="grid grid-cols-[4.75rem_2.25rem_3rem_1fr] items-center gap-x-2 gap-y-1 py-3 md:grid-cols-[7rem_2.5rem_minmax(7rem,1fr)_3.5rem_minmax(9rem,1.5fr)_6.5rem_4rem_auto] md:gap-x-3"
          >
            <span className="font-medium">
              {index === 0 ? 'Today' : formatDayAndDate(day.date, timezone)}
            </span>
            <WeatherIcon code={day.weatherCode} className="size-9" />
            <span className="hidden truncate text-sm md:block">{condition.label}</span>
            <span
              className="flex items-center gap-1 text-sm tabular-nums"
              title="Highest chance of precipitation during the day"
            >
              <Droplet
                aria-hidden
                className="size-3.5"
                style={{ color: 'var(--wx-precip-probability)' }}
              />
              {day.precipitationProbabilityMax !== null ? (
                `${Math.round(day.precipitationProbabilityMax)}%`
              ) : (
                <Unavailable short="–" />
              )}
              <span className="sr-only">chance of precipitation</span>
            </span>
            <span className="flex items-center gap-2 text-sm tabular-nums">
              <span className="w-9 shrink-0 text-right text-muted-foreground">
                <span className="sr-only">Low </span>
                {min ? joinValue(min) : <Unavailable short="–" />}
              </span>
              {range && day.temperatureMin !== null && day.temperatureMax !== null ? (
                <TemperatureRangeBar min={day.temperatureMin} max={day.temperatureMax} {...range} />
              ) : (
                <span className="flex-1" />
              )}
              <span className="w-9 shrink-0 font-semibold">
                <span className="sr-only">High </span>
                {max ? joinValue(max) : <Unavailable short="–" />}
              </span>
            </span>

            {/* One wrapped details line on mobile; separate grid columns from md up. */}
            <div className="col-span-full flex flex-wrap items-center gap-x-3 gap-y-1 pl-[5.25rem] text-xs text-muted-foreground tabular-nums md:contents md:text-sm">
              <span className="md:hidden">{condition.label}</span>
              <span
                className="flex items-center gap-1"
                title="Maximum wind speed and dominant direction"
              >
                {day.windDirectionDominant !== null ? (
                  <WindArrow degrees={day.windDirectionDominant} className="size-3.5" />
                ) : null}
                {wind ? joinValue(wind) : <Unavailable short="–" />}
                <span className="sr-only">maximum wind</span>
              </span>
              <span className="flex items-center gap-1" title="Average relative humidity">
                <Droplets
                  aria-hidden
                  className="size-3.5"
                  style={{ color: 'var(--wx-humidity)' }}
                />
                {humidity ? joinValue(humidity) : <Unavailable short="–" />}
                <span className="sr-only">average humidity</span>
              </span>
              <span className="flex items-center gap-2 whitespace-nowrap text-xs">
                <span className="flex items-center gap-0.5" title="Sunrise">
                  <Sunrise aria-hidden className="size-3.5" />
                  <span className="sr-only">Sunrise</span>
                  {day.sunrise !== null ? formatTime(day.sunrise, timezone) : '–'}
                </span>
                <span className="flex items-center gap-0.5" title="Sunset">
                  <Sunset aria-hidden className="size-3.5" />
                  <span className="sr-only">Sunset</span>
                  {day.sunset !== null ? formatTime(day.sunset, timezone) : '–'}
                </span>
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
