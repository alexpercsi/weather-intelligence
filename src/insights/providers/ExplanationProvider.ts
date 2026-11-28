import type { EnsembleSummary, Forecast } from '@/types/domain';

import type { InsightResult } from '../types';

export interface ExplanationInput {
  forecast: Forecast;
  ensemble: EnsembleSummary | null;
  now: number;
}

/**
 * Produces "Why this forecast?" insights. The rule-based provider is the only implementation.
 *
 * A future LLM provider must follow these rules:
 * - It receives the structured `Insight[]` (with evidence) from the rule-based provider and may
 *   only rephrase or connect them. It never receives raw API data to interpret on its own.
 * - Its output is validated before display: any number, variable or weather system not present
 *   in the evidence rejects the output, and the rule-based text is shown instead.
 * - It runs server-side (a small API behind nginx /api/) so no API key reaches the browser.
 */
export interface ExplanationProvider {
  readonly id: string;
  readonly label: string;
  explain(input: ExplanationInput): Promise<InsightResult>;
}
