import type { EnsembleSummary, Forecast } from '@/types/domain';

import type { Insight, InsightConfidence, InsightSeverity, TemplatedText } from '../types';
import type { Rule } from './rules/helpers';
import { drySpell, fog, precipitationWindow } from './rules/precipitation';
import { cloudChange, settledSummary, uvHigh } from './rules/sky';
import { feelsLike, frost, temperatureChange } from './rules/temperature';
import { frontPassage, pressureTrend, strongWind } from './rules/wind';
import { buildSignals } from './signals';

/** Every rule, in no particular order; ranking decides what is shown first. */
export const RULES: readonly Rule[] = [
  precipitationWindow,
  strongWind,
  frontPassage,
  temperatureChange,
  frost,
  fog,
  feelsLike,
  pressureTrend,
  uvHigh,
  cloudChange,
  drySpell,
];

const MAX_INSIGHTS = 6;
const SEVERITY_WEIGHT: Record<InsightSeverity, number> = { warning: 300, notice: 200, info: 100 };
const CONFIDENCE_WEIGHT: Record<InsightConfidence, number> = { high: 20, medium: 10, low: 0 };

/** Higher first: severity, then confidence, then how soon it applies. */
function score(insight: Insight, now: number): number {
  const hoursAway = Math.max(0, (insight.validFrom - now) / 3_600_000);
  return (
    SEVERITY_WEIGHT[insight.severity] +
    CONFIDENCE_WEIGHT[insight.confidence] -
    Math.min(hoursAway, 48) / 4
  );
}

export interface RuleRunResult {
  insights: Insight[];
  notes: TemplatedText[];
}

/**
 * Runs every rule against the forecast. A rule that throws is skipped (and logged) so one bug
 * cannot hide every other insight.
 */
export function runInsightRules(
  forecast: Forecast,
  ensemble: EnsembleSummary | null,
  now: number,
): RuleRunResult {
  const signals = buildSignals(forecast, ensemble, now);
  const notes: TemplatedText[] = [];
  if (signals.currentIndex === -1) {
    notes.push({
      template: 'The forecast does not cover the current hour, so no insights can be derived.',
    });
    return { insights: [], notes };
  }
  if (!ensemble) {
    notes.push({
      template:
        'Ensemble data is unavailable, so confidence is based on lead time and signal strength only.',
    });
  }

  const insights: Insight[] = [];
  for (const rule of RULES) {
    try {
      const insight = rule(signals);
      if (insight) insights.push(insight);
    } catch (error) {
      console.error(`Insight rule "${rule.name}" failed`, error);
    }
  }
  if (insights.length === 0) {
    const summary = settledSummary(signals);
    if (summary) insights.push(summary);
  }

  insights.sort((a, b) => score(b, now) - score(a, now));
  return { insights: insights.slice(0, MAX_INSIGHTS), notes };
}
