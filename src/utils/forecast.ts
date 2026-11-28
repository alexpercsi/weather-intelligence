import type { DailyPoint, Forecast, HourlyPoint } from '@/types/domain';

import { HOUR_MS, localDateKey } from './time';

/** Index of the hourly point whose hour contains `now`, or -1 if `now` is outside the series. */
export function currentHourIndex(hourly: readonly HourlyPoint[], now: number): number {
  for (let index = hourly.length - 1; index >= 0; index -= 1) {
    const point = hourly[index];
    if (point && point.time <= now) return now < point.time + HOUR_MS ? index : -1;
  }
  return -1;
}

/** The next `count` hours starting with the current hour. */
export function upcomingHours(
  hourly: readonly HourlyPoint[],
  now: number,
  count: number,
): HourlyPoint[] {
  const start = currentHourIndex(hourly, now);
  const from = start === -1 ? hourly.findIndex((point) => point.time > now) : start;
  return from === -1 ? [] : hourly.slice(from, from + count);
}

/** Up to `count` hours before the current hour, plus the upcoming `ahead` hours, for charts. */
export function chartHours(
  hourly: readonly HourlyPoint[],
  now: number,
  past: number,
  ahead: number,
): HourlyPoint[] {
  const start = currentHourIndex(hourly, now);
  if (start === -1) return upcomingHours(hourly, now, ahead);
  return hourly.slice(Math.max(0, start - past), start + ahead);
}

/** Index of the daily point for the location's current calendar day. */
export function todayIndex(daily: readonly DailyPoint[], timeZone: string, now: number): number {
  const today = localDateKey(now, timeZone);
  return daily.findIndex((day) => localDateKey(day.date, timeZone) === today);
}

/** Today and the following days, up to `count` days. */
export function upcomingDays(
  daily: readonly DailyPoint[],
  timeZone: string,
  now: number,
  count: number,
): DailyPoint[] {
  const start = todayIndex(daily, timeZone, now);
  return start === -1 ? daily.slice(0, count) : daily.slice(start, start + count);
}

/** Today's daily summary, or null if the series does not cover today. */
export function todaySummary(forecast: Forecast, now: number): DailyPoint | null {
  const index = todayIndex(forecast.daily, forecast.meta.timezone, now);
  return index === -1 ? null : (forecast.daily[index] ?? null);
}

/** The hourly point for the current hour, if the series covers it. */
export function currentHour(forecast: Forecast, now: number): HourlyPoint | null {
  const index = currentHourIndex(forecast.hourly, now);
  return index === -1 ? null : (forecast.hourly[index] ?? null);
}
