import { HOUR_MS } from '@/utils/time';

import type { EvidenceItem, Insight, TemplatedText } from '../../types';
import { capped, combine, fromLeadTime, fromSignalStrength } from '../confidence';
import {
  angleChange,
  extreme,
  hourAt,
  hoursAgo,
  hoursAhead,
  upcoming,
  type Signals,
} from '../signals';
import { value } from './helpers';

const STRONG_GUST_KMH = 50;
const SEVERE_GUST_KMH = 75;

/** Strong gusts in the next 24 hours, with rapid pressure change as the likely driver. */
export function strongWind(signals: Signals): Insight | null {
  const window = upcoming(signals, 24);
  const gust = extreme(window, 'windGusts', 'max');
  if (!gust || gust.value < STRONG_GUST_KMH) return null;
  const peakHour = hourAt(signals, gust.time);
  const before = hourAt(signals, gust.time - 3 * HOUR_MS);
  const after = hourAt(signals, gust.time + 3 * HOUR_MS);
  const pressureChange =
    typeof before?.pressureMsl === 'number' && typeof after?.pressureMsl === 'number'
      ? after.pressureMsl - before.pressureMsl
      : null;

  const evidence: EvidenceItem[] = [
    {
      label: 'Strongest gust',
      value: value('windSpeed', gust.value),
      time: gust.time,
      source: 'forecast',
    },
  ];
  if (typeof peakHour?.windSpeed === 'number') {
    evidence.push({
      label: 'Sustained wind then',
      value: value('windSpeed', peakHour.windSpeed),
      time: gust.time,
      source: 'forecast',
    });
  }

  let cause: TemplatedText | undefined;
  let isInference = false;
  if (pressureChange !== null && Math.abs(pressureChange) >= 3) {
    isInference = true;
    evidence.push({
      label: 'Pressure change over 6 hours around the peak',
      value: value('pressureDelta', pressureChange),
      source: 'forecast',
    });
    cause = {
      template:
        'Pressure changes quickly around then ({change} in 6 hours), a sign of a steep pressure difference between weather systems, which drives stronger winds.',
      values: { change: value('pressureDelta', Math.abs(pressureChange)) },
    };
  }

  const direction = peakHour?.windDirection ?? null;
  return {
    id: 'strong-wind',
    category: 'wind',
    severity: gust.value >= SEVERE_GUST_KMH ? 'warning' : 'notice',
    title: gust.value >= SEVERE_GUST_KMH ? 'Very strong gusts' : 'Strong gusts',
    text: {
      template: `Gusts up to {gust} are forecast around {time}${typeof peakHour?.windSpeed === 'number' ? ', with sustained winds of {wind}' : ''}${direction !== null ? ' from the {direction}' : ''}.`,
      values: {
        gust: value('windSpeed', gust.value),
        time: value('time', gust.time),
        ...(typeof peakHour?.windSpeed === 'number'
          ? { wind: value('windSpeed', peakHour.windSpeed) }
          : {}),
        ...(direction !== null ? { direction: value('direction', direction) } : {}),
      },
    },
    cause,
    evidence,
    ...combine(
      fromLeadTime(hoursAhead(signals, gust.time)),
      fromSignalStrength(gust.value - STRONG_GUST_KMH, 15, 'wind forecast'),
    ),
    isInference,
    validFrom: gust.time - HOUR_MS,
    validTo: gust.time + 2 * HOUR_MS,
  };
}

/** Rapid pressure change over the last 3 hours (model values for the recent past). */
export function pressureTrend(signals: Signals): Insight | null {
  const now = hourAt(signals, signals.now);
  const earlier = hoursAgo(signals, 3);
  if (typeof now?.pressureMsl !== 'number' || typeof earlier?.pressureMsl !== 'number') return null;
  const change = now.pressureMsl - earlier.pressureMsl;
  if (Math.abs(change) < 3) return null;
  const isFalling = change < 0;

  return {
    id: 'pressure-trend',
    category: 'pressure',
    severity: isFalling ? 'notice' : 'info',
    title: isFalling ? 'Pressure falling fast' : 'Pressure rising fast',
    text: {
      template: `Air pressure is ${isFalling ? 'falling' : 'rising'} quickly: {change} in the last 3 hours, now {pressure}.`,
      values: {
        change: value('pressureDelta', Math.abs(change)),
        pressure: value('pressure', now.pressureMsl),
      },
    },
    cause: {
      template: isFalling
        ? 'Rapidly falling pressure usually means a low-pressure system is approaching, often with wind and precipitation.'
        : 'Rapidly rising pressure usually follows a passing low and often brings clearing, more settled weather.',
    },
    evidence: [
      {
        label: 'Pressure 3 hours ago',
        value: value('pressure', earlier.pressureMsl),
        time: earlier.time,
        source: 'forecast',
      },
      {
        label: 'Pressure now',
        value: value('pressure', now.pressureMsl),
        time: now.time,
        source: 'forecast',
      },
    ],
    ...combine(fromLeadTime(0), fromSignalStrength(change, 3, 'pressure trend')),
    isInference: true,
    validFrom: earlier.time,
    validTo: now.time + HOUR_MS,
  };
}

/**
 * Front-like pattern within 24 hours: pressure bottoms out then rises, the wind veers and the air
 * aloft cools. Fronts are not part of the forecast data, so this is always labelled an inference.
 */
export function frontPassage(signals: Signals): Insight | null {
  const window = upcoming(signals, 24);
  const minimum = extreme(window.slice(3, 21), 'pressureMsl', 'min');
  if (!minimum) return null;
  const before = hourAt(signals, minimum.time - 6 * HOUR_MS);
  const after = hourAt(signals, minimum.time + 6 * HOUR_MS);
  const later = hourAt(signals, minimum.time + 12 * HOUR_MS);
  if (
    typeof before?.pressureMsl !== 'number' ||
    typeof after?.pressureMsl !== 'number' ||
    before.windDirection === null ||
    after.windDirection === null ||
    before.temperature850hPa === null ||
    typeof later?.temperature850hPa !== 'number'
  ) {
    return null;
  }
  const fall = before.pressureMsl - minimum.value;
  const rise = after.pressureMsl - minimum.value;
  const veer = angleChange(before.windDirection, after.windDirection);
  const cooling = before.temperature850hPa - later.temperature850hPa;
  if (fall < 2 || rise < 2 || veer < 45 || cooling < 3) return null;

  return {
    id: 'front-passage',
    category: 'pressure',
    severity: 'notice',
    title: 'Cold front likely passing',
    text: {
      template: 'A change to cooler air is likely around {time}.',
      values: { time: value('time', minimum.time) },
    },
    cause: {
      template:
        'The forecast shows the pattern of a cold front: pressure bottoms out at {pressure} and then rises, winds turn from the {from} to the {to}, and the air about 1.5 km up cools by {cooling}.',
      values: {
        pressure: value('pressure', minimum.value),
        from: value('direction', before.windDirection),
        to: value('direction', after.windDirection),
        cooling: value('temperatureDelta', cooling),
      },
    },
    evidence: [
      {
        label: 'Lowest pressure',
        value: value('pressure', minimum.value),
        time: minimum.time,
        source: 'forecast',
      },
      {
        label: 'Wind direction before',
        value: value('direction', before.windDirection),
        time: before.time,
        source: 'forecast',
      },
      {
        label: 'Wind direction after',
        value: value('direction', after.windDirection),
        time: after.time,
        source: 'forecast',
      },
      {
        label: 'Cooling at 850 hPa over 12 hours',
        value: value('temperatureDelta', cooling),
        source: 'forecast',
      },
    ],
    ...combine(
      fromLeadTime(hoursAhead(signals, minimum.time)),
      capped(
        'medium',
        'Weather fronts are not in the forecast data; this is inferred from the pattern.',
      ),
    ),
    isInference: true,
    validFrom: minimum.time - 3 * HOUR_MS,
    validTo: minimum.time + 6 * HOUR_MS,
  };
}
