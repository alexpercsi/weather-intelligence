import type { HourlyPoint } from '@/types/domain';
import { HOUR_MS } from '@/utils/time';

import type { EvidenceItem, Insight, TemplatedText } from '../../types';
import { capped, combine, fromLeadTime, fromPrecipitationAgreement } from '../confidence';
import {
  extreme,
  hourAt,
  hoursAhead,
  precipitationKind,
  sum,
  upcoming,
  type Signals,
} from '../signals';
import { capitalise, likelihood, value } from './helpers';

const LIKELY_PROBABILITY = 50;
const WET_HOUR_MM = 0.3;

function isWetHour(hour: HourlyPoint): boolean {
  if (hour.precipitationProbability !== null)
    return hour.precipitationProbability >= LIKELY_PROBABILITY;
  return (hour.precipitation ?? 0) >= WET_HOUR_MM;
}

/** First run of wet hours in `hours`, allowing single dry hours inside it. */
export function firstWetWindow(hours: readonly HourlyPoint[]): HourlyPoint[] | null {
  const start = hours.findIndex(isWetHour);
  if (start === -1) return null;
  let end = start;
  for (let index = start + 1; index < hours.length; index += 1) {
    const hour = hours[index]!;
    if (isWetHour(hour)) end = index;
    else if (!(hours[index + 1] && isWetHour(hours[index + 1]!))) break;
  }
  return hours.slice(start, end + 1);
}

/** The next period of likely precipitation within 24 hours, and what drives it. */
export function precipitationWindow(signals: Signals): Insight | null {
  const window = firstWetWindow(upcoming(signals, 24));
  if (!window) return null;
  const first = window[0]!;
  const last = window[window.length - 1]!;
  const kind = precipitationKind(window);
  const peakChance = extreme(window, 'precipitationProbability', 'max');
  const total = sum(window, 'precipitation');
  const cape = extreme(window, 'cape', 'max');
  const liftedIndex = extreme(window, 'liftedIndex', 'min');

  const evidence: EvidenceItem[] = [];
  if (peakChance) {
    evidence.push({
      label: 'Highest chance of precipitation',
      value: value('percent', peakChance.value),
      time: peakChance.time,
      source: 'forecast',
    });
  }
  if (total !== null) {
    evidence.push({
      label: 'Total precipitation in this period',
      value: value('precipitation', total),
      source: 'forecast',
    });
  }

  // Cause, strongest evidence first.
  let cause: TemplatedText | undefined;
  let isInference = false;
  const before = hourAt(signals, first.time - 6 * HOUR_MS);
  const pressureDrop =
    typeof before?.pressureMsl === 'number' && first.pressureMsl !== null
      ? first.pressureMsl - before.pressureMsl
      : null;
  if (cape && cape.value >= 500) {
    evidence.push({
      label: 'Highest CAPE (instability)',
      value: value('cape', cape.value),
      time: cape.time,
      source: 'forecast',
    });
    if (liftedIndex) {
      evidence.push({
        label: 'Lowest lifted index',
        value: value('index', liftedIndex.value),
        time: liftedIndex.time,
        source: 'forecast',
      });
    }
    cause = {
      template: `The atmosphere becomes unstable (CAPE up to {cape}), so rising air can build shower${kind === 'thunderstorms' ? ' and thunderstorm' : ''} clouds.`,
      values: { cape: value('cape', cape.value) },
    };
  } else if (pressureDrop !== null && pressureDrop <= -2) {
    isInference = true;
    evidence.push({
      label: 'Pressure change in the 6 hours before',
      value: value('pressureDelta', pressureDrop),
      source: 'forecast',
    });
    cause = {
      template:
        'Pressure falls by {drop} in the 6 hours before it starts, typical of an approaching low-pressure system that lifts moist air.',
      values: { drop: value('pressureDelta', Math.abs(pressureDrop)) },
    };
  } else if (first.relativeHumidity !== null && first.relativeHumidity >= 90) {
    evidence.push({
      label: 'Humidity at the start',
      value: value('percent', first.relativeHumidity),
      time: first.time,
      source: 'forecast',
    });
    cause = {
      template:
        'The air becomes nearly saturated (humidity {humidity}), so clouds can produce precipitation.',
      values: { humidity: value('percent', first.relativeHumidity) },
    };
  }

  const assessment = combine(
    fromLeadTime(hoursAhead(signals, first.time)),
    fromPrecipitationAgreement(signals.ensemble, first.time, last.time + HOUR_MS, true),
  );
  const word = likelihood(assessment.confidence);
  const hasTotal = total !== null && total >= 0.1;
  const isOngoing = first.time <= signals.now;

  return {
    id: 'precipitation-window',
    category: 'precipitation',
    severity:
      kind === 'thunderstorms' || kind === 'freezing rain'
        ? 'warning'
        : (total ?? 0) >= 10
          ? 'notice'
          : 'info',
    title: `${capitalise(kind)} ${kind === 'thunderstorms' ? 'possible' : word}`,
    text: {
      template: `${capitalise(kind)} ${kind === 'thunderstorms' ? 'are' : 'is'} ${word} ${isOngoing ? 'now' : 'from {start}'} until about {end}${peakChance ? ', with up to {chance} chance' : ''}${hasTotal ? ' and about {total} in total' : ''}.`,
      values: {
        start: value('time', first.time),
        end: value('time', last.time + HOUR_MS),
        ...(peakChance ? { chance: value('percent', peakChance.value) } : {}),
        ...(hasTotal ? { total: value('precipitation', total) } : {}),
      },
    },
    cause,
    evidence,
    ...assessment,
    isInference,
    validFrom: first.time,
    validTo: last.time + HOUR_MS,
  };
}

/** No precipitation expected in the next 24 hours. */
export function drySpell(signals: Signals): Insight | null {
  const window = upcoming(signals, 24);
  if (window.length < 12) return null;
  const peakChance = extreme(window, 'precipitationProbability', 'max');
  const total = sum(window, 'precipitation');
  if (!peakChance || peakChance.value >= 30 || (total ?? 0) >= 0.2) return null;

  const pressure = signals.current?.pressureMsl ?? null;
  const isHighPressure = pressure !== null && pressure >= 1020;
  const last = window[window.length - 1]!;

  return {
    id: 'dry-spell',
    category: 'precipitation',
    severity: 'info',
    title: 'Staying dry',
    text: {
      template:
        'No precipitation is expected over the next 24 hours; the highest chance is {chance}.',
      values: { chance: value('percent', peakChance.value) },
    },
    cause: isHighPressure
      ? {
          template:
            'High pressure ({pressure}) keeps the air sinking and stable, which suppresses rain clouds.',
          values: { pressure: value('pressure', pressure) },
        }
      : undefined,
    evidence: [
      {
        label: 'Highest chance of precipitation',
        value: value('percent', peakChance.value),
        time: peakChance.time,
        source: 'forecast',
      },
      ...(pressure !== null
        ? [
            {
              label: 'Sea-level pressure now',
              value: value('pressure', pressure),
              source: 'forecast' as const,
            },
          ]
        : []),
    ],
    ...combine(
      fromLeadTime(0),
      fromPrecipitationAgreement(signals.ensemble, signals.now, last.time + HOUR_MS, false),
    ),
    isInference: false,
    validFrom: signals.now,
    validTo: last.time + HOUR_MS,
  };
}

/** Fog risk: air close to saturation with light winds in the next 12 hours. */
export function fog(signals: Signals): Insight | null {
  const candidate = upcoming(signals, 12).find((hour) => {
    if (hour.temperature === null || hour.dewPoint === null || hour.windSpeed === null)
      return false;
    const isNearSaturation = hour.temperature - hour.dewPoint <= 1;
    const isFogCode = hour.weatherCode === 45 || hour.weatherCode === 48;
    const isLowVisibility = hour.visibility !== null && hour.visibility <= 1000;
    return isNearSaturation && hour.windSpeed <= 8 && (isFogCode || isLowVisibility);
  });
  if (!candidate) return null;
  const spread = candidate.temperature! - candidate.dewPoint!;

  return {
    id: 'fog',
    category: 'visibility',
    severity: 'notice',
    title: 'Fog possible',
    text: {
      template: `Fog may form around {time}${candidate.visibility !== null ? ', with visibility down to about {visibility}' : ''}.`,
      values: {
        time: value('time', candidate.time),
        ...(candidate.visibility !== null
          ? { visibility: value('distance', candidate.visibility) }
          : {}),
      },
    },
    cause: {
      template:
        'The air is close to saturation (dew point within {spread} of the temperature) and winds are light ({wind}), so moisture condenses near the ground.',
      values: {
        spread: value('temperatureDelta', spread),
        wind: value('windSpeed', candidate.windSpeed!),
      },
    },
    evidence: [
      {
        label: 'Temperature',
        value: value('temperature', candidate.temperature!),
        time: candidate.time,
        source: 'forecast',
      },
      {
        label: 'Dew point',
        value: value('temperature', candidate.dewPoint!),
        time: candidate.time,
        source: 'forecast',
      },
      {
        label: 'Wind speed',
        value: value('windSpeed', candidate.windSpeed!),
        time: candidate.time,
        source: 'forecast',
      },
      ...(candidate.visibility !== null
        ? [
            {
              label: 'Visibility',
              value: value('distance', candidate.visibility),
              time: candidate.time,
              source: 'forecast' as const,
            },
          ]
        : []),
    ],
    ...combine(
      fromLeadTime(hoursAhead(signals, candidate.time)),
      capped('medium', 'Fog depends on local conditions that models resolve poorly.'),
    ),
    isInference: false,
    validFrom: candidate.time,
    validTo: candidate.time + HOUR_MS,
  };
}
