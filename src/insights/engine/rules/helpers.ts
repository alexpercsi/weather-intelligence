import type { Insight, InsightConfidence, InsightValue, Quantity } from '../../types';
import type { Signals } from '../signals';

export type Rule = (signals: Signals) => Insight | null;

export const value = (quantity: Quantity, amount: number): InsightValue => ({
  quantity,
  value: amount,
});

/** Hedged wording that follows the app's confidence: never state a forecast as certain. */
export function likelihood(confidence: InsightConfidence): string {
  if (confidence === 'high') return 'expected';
  if (confidence === 'medium') return 'likely';
  return 'possible';
}

export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Calendar-day hours of a day (local midnight to next midnight) from the hourly series. */
export function hoursOfDay(signals: Signals, dayStart: number) {
  const dayEnd = dayStart + 24 * 3_600_000;
  return signals.hourly.filter((hour) => hour.time >= dayStart && hour.time < dayEnd);
}
