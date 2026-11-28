import type { EnsembleSummary } from '@/types/domain';
import { HOUR_MS } from '@/utils/time';

import type { InsightConfidence, TemplatedText } from '../types';

/**
 * The app's confidence in an insight. It combines how far ahead the event is, how clearly the
 * data shows it, and (when available) whether the ensemble members agree. It is an estimate by
 * this app, shown separately from the ensemble's own spread.
 */

export interface Assessment {
  level: InsightConfidence;
  reason: TemplatedText;
}

const RANK: Record<InsightConfidence, number> = { low: 0, medium: 1, high: 2 };

export function lowest(...levels: InsightConfidence[]): InsightConfidence {
  return levels.reduce((worst, level) => (RANK[level] < RANK[worst] ? level : worst), 'high');
}

/** Combines assessments: the overall level is the weakest one; every reason is kept. */
export function combine(...assessments: (Assessment | null)[]): {
  confidence: InsightConfidence;
  confidenceReasons: TemplatedText[];
} {
  const present = assessments.filter((assessment) => assessment !== null);
  return {
    confidence: lowest(...present.map((assessment) => assessment.level)),
    confidenceReasons: present.map((assessment) => assessment.reason),
  };
}

export function fromLeadTime(hoursAhead: number): Assessment {
  if (hoursAhead <= 24) return { level: 'high', reason: { template: 'Within the next 24 hours.' } };
  if (hoursAhead <= 72) return { level: 'medium', reason: { template: '1 to 3 days ahead.' } };
  return {
    level: 'low',
    reason: { template: 'More than 3 days ahead; forecasts become less reliable.' },
  };
}

/** How far above its threshold a signal is: twice the threshold or more counts as clear. */
export function fromSignalStrength(value: number, threshold: number, label: string): Assessment {
  const isClear = Math.abs(value) >= Math.abs(threshold) * 2;
  return {
    level: isClear ? 'high' : 'medium',
    reason: {
      template: isClear ? `Clear signal in the ${label}.` : `Moderate signal in the ${label}.`,
    },
  };
}

/** Caps a level, e.g. for phenomena that models predict poorly (fog). */
export function capped(level: InsightConfidence, reason: string): Assessment {
  return { level, reason: { template: reason } };
}

function windowHours(ensemble: EnsembleSummary, from: number, to: number) {
  return ensemble.hourly.filter((hour) => hour.time + HOUR_MS > from && hour.time <= to);
}

/** Agreement of ensemble temperatures (10th–90th percentile spread) over a time window. */
export function fromTemperatureSpread(
  ensemble: EnsembleSummary | null,
  from: number,
  to: number,
): Assessment | null {
  if (!ensemble) return null;
  const spreads = windowHours(ensemble, from, to)
    .map((hour) =>
      hour.temperatureP10 === null || hour.temperatureP90 === null
        ? null
        : hour.temperatureP90 - hour.temperatureP10,
    )
    .filter((spread) => spread !== null);
  if (spreads.length === 0) return null;
  const spread = Math.max(...spreads);
  const values = { spread: { quantity: 'temperatureDelta' as const, value: spread } };
  if (spread <= 3) {
    return {
      level: 'high',
      reason: {
        template: 'Ensemble members agree closely (temperature spread up to {spread}).',
        values,
      },
    };
  }
  if (spread <= 6) {
    return {
      level: 'medium',
      reason: {
        template: 'Ensemble members differ somewhat (temperature spread up to {spread}).',
        values,
      },
    };
  }
  return {
    level: 'low',
    reason: { template: 'Ensemble members disagree (temperature spread up to {spread}).', values },
  };
}

/**
 * Agreement of ensemble members about precipitation in a window. `expectWet` is true when the
 * insight says precipitation is coming, false when it says the period stays dry.
 */
export function fromPrecipitationAgreement(
  ensemble: EnsembleSummary | null,
  from: number,
  to: number,
  expectWet: boolean,
): Assessment | null {
  if (!ensemble) return null;
  const shares = windowHours(ensemble, from, to)
    .map((hour) => hour.precipitationShare)
    .filter((share) => share !== null);
  if (shares.length === 0) return null;
  const share = Math.max(...shares);
  const values = { share: { quantity: 'share' as const, value: share } };
  const reason = {
    template: '{share} of ensemble members show precipitation at some point.',
    values,
  };
  if (expectWet) {
    return { level: share >= 0.7 ? 'high' : share >= 0.4 ? 'medium' : 'low', reason };
  }
  return { level: share <= 0.1 ? 'high' : share <= 0.3 ? 'medium' : 'low', reason };
}
