import { uvCategory } from '@/utils/format';
import { HOUR_MS } from '@/utils/time';

import type { Insight } from '../../types';
import { combine, fromLeadTime } from '../confidence';
import { extreme, hoursAhead, mean, upcoming, type Signals } from '../signals';
import { value } from './helpers';

/** High UV later today (daylight hours remaining in the next 12 hours). */
export function uvHigh(signals: Signals): Insight | null {
  const peak = extreme(
    upcoming(signals, 12).filter((hour) => hour.isDay !== false),
    'uvIndex',
    'max',
  );
  if (!peak || peak.value < 6) return null;
  const category = uvCategory(peak.value).toLowerCase();

  return {
    id: 'uv-high',
    category: 'sun',
    severity: peak.value >= 8 ? 'notice' : 'info',
    title: 'Strong UV',
    text: {
      template: `The UV index peaks at {uv} (${category}) around {time}. Sun protection is advisable around midday.`,
      values: { uv: value('uvIndex', peak.value), time: value('time', peak.time) },
    },
    evidence: [
      {
        label: 'Peak UV index',
        value: value('uvIndex', peak.value),
        time: peak.time,
        source: 'forecast',
      },
    ],
    ...combine(fromLeadTime(hoursAhead(signals, peak.time))),
    isInference: false,
    validFrom: peak.time - 2 * HOUR_MS,
    validTo: peak.time + 2 * HOUR_MS,
  };
}

/** Overcast now, mostly clear within 6 hours (or the reverse). */
export function cloudChange(signals: Signals): Insight | null {
  const now = signals.current?.cloudCover ?? null;
  const next = upcoming(signals, 7).slice(3);
  const later = mean(next, 'cloudCover');
  if (now === null || later === null || next.length === 0) return null;
  const isClearing = now >= 80 && later <= 30;
  const isClouding = now <= 20 && later >= 80;
  if (!isClearing && !isClouding) return null;
  const time = next[0]!.time;

  return {
    id: 'cloud-change',
    category: 'clouds',
    severity: 'info',
    title: isClearing ? 'Skies clearing' : 'Clouds moving in',
    text: {
      template: `Cloud cover is forecast to go from {now} to about {later} by {time}.`,
      values: {
        now: value('percent', now),
        later: value('percent', later),
        time: value('time', time),
      },
    },
    evidence: [
      { label: 'Cloud cover now', value: value('percent', now), source: 'forecast' },
      {
        label: 'Average cloud cover in 3 to 6 hours',
        value: value('percent', later),
        source: 'forecast',
      },
    ],
    ...combine(fromLeadTime(hoursAhead(signals, time))),
    isInference: false,
    validFrom: signals.now,
    validTo: time + 3 * HOUR_MS,
  };
}

/** Fallback when no other rule fires: a plain summary of the next 24 hours. */
export function settledSummary(signals: Signals): Insight | null {
  const window = upcoming(signals, 24);
  const low = extreme(window, 'temperature', 'min');
  const high = extreme(window, 'temperature', 'max');
  if (!low || !high) return null;
  const last = window[window.length - 1]!;

  return {
    id: 'settled-summary',
    category: 'summary',
    severity: 'info',
    title: 'No major changes',
    text: {
      template:
        'No significant changes stand out in the next 24 hours. Temperatures range from {low} to {high}.',
      values: { low: value('temperature', low.value), high: value('temperature', high.value) },
    },
    evidence: [
      {
        label: 'Lowest temperature',
        value: value('temperature', low.value),
        time: low.time,
        source: 'forecast',
      },
      {
        label: 'Highest temperature',
        value: value('temperature', high.value),
        time: high.time,
        source: 'forecast',
      },
    ],
    ...combine(fromLeadTime(0)),
    isInference: false,
    validFrom: signals.now,
    validTo: last.time + HOUR_MS,
  };
}
