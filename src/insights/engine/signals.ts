import type {
  CurrentConditions,
  DailyPoint,
  EnsembleSummary,
  Forecast,
  HourlyPoint,
  HourlyVariable,
} from '@/types/domain';
import { currentHourIndex, todayIndex } from '@/utils/forecast';
import { HOUR_MS } from '@/utils/time';

/** Everything the rules read, derived once from the forecast. */
export interface Signals {
  now: number;
  timezone: string;
  current: CurrentConditions | null;
  hourly: readonly HourlyPoint[];
  /** Index of the hour containing `now`, or -1. */
  currentIndex: number;
  today: DailyPoint | null;
  tomorrow: DailyPoint | null;
  ensemble: EnsembleSummary | null;
}

export function buildSignals(
  forecast: Forecast,
  ensemble: EnsembleSummary | null,
  now: number,
): Signals {
  const dayIndex = todayIndex(forecast.daily, forecast.meta.timezone, now);
  return {
    now,
    timezone: forecast.meta.timezone,
    current: forecast.current,
    hourly: forecast.hourly,
    currentIndex: currentHourIndex(forecast.hourly, now),
    today: dayIndex === -1 ? null : (forecast.daily[dayIndex] ?? null),
    tomorrow: dayIndex === -1 ? null : (forecast.daily[dayIndex + 1] ?? null),
    ensemble,
  };
}

/** Hours from the current hour onwards (inclusive), `count` long. */
export function upcoming(signals: Signals, count: number): HourlyPoint[] {
  if (signals.currentIndex === -1) return [];
  return signals.hourly.slice(signals.currentIndex, signals.currentIndex + count);
}

/** The hour `hoursAgo` before the current one (model values for the recent past). */
export function hoursAgo(signals: Signals, hours: number): HourlyPoint | null {
  if (signals.currentIndex === -1) return null;
  return signals.hourly[signals.currentIndex - hours] ?? null;
}

/** The hourly point whose hour contains `time`. */
export function hourAt(signals: Signals, time: number): HourlyPoint | null {
  return signals.hourly.find((hour) => hour.time <= time && time < hour.time + HOUR_MS) ?? null;
}

export interface Extreme {
  value: number;
  time: number;
}

/** Largest or smallest non-null value of a variable, with its time. */
export function extreme(
  points: readonly HourlyPoint[],
  variable: HourlyVariable,
  kind: 'max' | 'min',
): Extreme | null {
  let best: Extreme | null = null;
  for (const point of points) {
    const value = point[variable];
    if (typeof value !== 'number') continue;
    if (!best || (kind === 'max' ? value > best.value : value < best.value)) {
      best = { value, time: point.time };
    }
  }
  return best;
}

export function mean(points: readonly HourlyPoint[], variable: HourlyVariable): number | null {
  const values = points
    .map((point) => point[variable])
    .filter((value) => typeof value === 'number');
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function sum(points: readonly HourlyPoint[], variable: HourlyVariable): number | null {
  const values = points
    .map((point) => point[variable])
    .filter((value) => typeof value === 'number');
  return values.length === 0 ? null : values.reduce((total, value) => total + value, 0);
}

/** Signed smallest angle from `from` to `to` in degrees (-180…180]; positive = clockwise (veering). */
export function angleChange(from: number, to: number): number {
  const difference = ((((to - from) % 360) + 540) % 360) - 180;
  return difference === -180 ? 180 : difference;
}

export function hoursAhead(signals: Signals, time: number): number {
  return (time - signals.now) / HOUR_MS;
}

const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);
const THUNDER_CODES = new Set([95, 96, 99]);
const FREEZING_CODES = new Set([56, 57, 66, 67]);
const DRIZZLE_CODES = new Set([51, 53, 55]);

export type PrecipitationKind = 'thunderstorms' | 'snow' | 'freezing rain' | 'drizzle' | 'rain';

/** Dominant precipitation type over some hours, from the model's weather codes. */
export function precipitationKind(points: readonly HourlyPoint[]): PrecipitationKind {
  const codes = points.map((point) => point.weatherCode).filter((code) => code !== null);
  const count = (set: Set<number>) => codes.filter((code) => set.has(code)).length;
  if (count(THUNDER_CODES) > 0) return 'thunderstorms';
  if (count(FREEZING_CODES) > 0) return 'freezing rain';
  if (count(SNOW_CODES) > codes.length / 2) return 'snow';
  if (count(DRIZZLE_CODES) > codes.length / 2) return 'drizzle';
  return 'rain';
}
