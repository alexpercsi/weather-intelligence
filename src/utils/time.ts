/**
 * Time formatting in the *location's* time zone (from the forecast), not the browser's, so a
 * forecast for Tokyo viewed from Bucharest shows Tokyo times.
 */

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${timeZone}|${JSON.stringify(options)}`;
  let cached = formatterCache.get(key);
  if (!cached) {
    try {
      cached = new Intl.DateTimeFormat(undefined, { ...options, timeZone });
    } catch {
      // Unknown time zone identifier: fall back to UTC rather than crash.
      cached = new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' });
    }
    formatterCache.set(key, cached);
  }
  return cached;
}

/** "14:00" or "2 PM" depending on the user's locale. */
export function formatHour(epochMs: number, timeZone: string): string {
  return formatter(timeZone, { hour: 'numeric' }).format(epochMs);
}

/** "14:35" / "2:35 PM". */
export function formatTime(epochMs: number, timeZone: string): string {
  return formatter(timeZone, { hour: 'numeric', minute: '2-digit' }).format(epochMs);
}

/** "Sat" */
export function formatWeekday(epochMs: number, timeZone: string): string {
  return formatter(timeZone, { weekday: 'short' }).format(epochMs);
}

/** "Sat 29 Nov" */
export function formatDayAndDate(epochMs: number, timeZone: string): string {
  return formatter(timeZone, { weekday: 'short', day: 'numeric', month: 'short' }).format(epochMs);
}

/** "Sat 29 Nov, 14:00" */
export function formatDateTime(epochMs: number, timeZone: string): string {
  return formatter(timeZone, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(epochMs);
}

/** Hour of day (0–23) of an instant in a time zone. */
export function localHour(epochMs: number, timeZone: string): number {
  const hour = formatter(timeZone, { hour: 'numeric', hourCycle: 'h23' })
    .formatToParts(epochMs)
    .find((part) => part.type === 'hour')?.value;
  return Number(hour) % 24;
}

/** Calendar-day key of an instant in a time zone, for comparing days (format is locale-dependent). */
export function localDateKey(epochMs: number, timeZone: string): string {
  return formatter(timeZone, { year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(epochMs)
    .filter((part) => part.type !== 'literal')
    .map((part) => part.value)
    .join('-');
}

const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

/** "just now", "5 minutes ago", "2 hours ago". */
export function formatRelative(epochMs: number, now: number = Date.now()): string {
  const seconds = Math.round((epochMs - now) / 1000);
  const absolute = Math.abs(seconds);
  if (absolute < 45) return 'just now';
  if (absolute < 3600) return relativeFormat.format(Math.round(seconds / 60), 'minute');
  if (absolute < 86_400) return relativeFormat.format(Math.round(seconds / 3600), 'hour');
  return relativeFormat.format(Math.round(seconds / 86_400), 'day');
}

export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;
