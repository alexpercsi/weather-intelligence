import { runInsightRules } from '../engine';
import type { ExplanationProvider } from './ExplanationProvider';

/** Deterministic explanations from meteorological rules over the forecast data. */
export const ruleBasedProvider: ExplanationProvider = {
  id: 'rules',
  label: 'Rule-based analysis of the forecast data',
  async explain({ forecast, ensemble, now }) {
    const { insights, notes } = runInsightRules(forecast, ensemble, now);
    return {
      insights,
      notes,
      provider: { id: this.id, label: this.label },
      generatedAt: now,
    };
  },
};

/** The active provider. Swap here to add e.g. an LLM-backed provider later. */
export const explanationProvider: ExplanationProvider = ruleBasedProvider;
