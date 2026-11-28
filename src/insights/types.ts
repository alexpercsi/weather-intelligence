/**
 * Insight types. Insights are unit-agnostic: numbers stay in canonical metric units inside typed
 * placeholders, and render.ts formats them in the user's units at display time.
 */

export type InsightCategory =
  | 'temperature'
  | 'precipitation'
  | 'wind'
  | 'pressure'
  | 'comfort'
  | 'visibility'
  | 'sun'
  | 'clouds'
  | 'summary';

export type InsightSeverity = 'info' | 'notice' | 'warning';

/** The app's own confidence in an insight, not a property of the forecast data. */
export type InsightConfidence = 'high' | 'medium' | 'low';

export type Quantity =
  | 'temperature'
  | 'temperatureDelta'
  | 'windSpeed'
  | 'pressure'
  | 'pressureDelta'
  | 'precipitation'
  | 'percent'
  | 'share'
  | 'distance'
  | 'uvIndex'
  | 'index'
  | 'cape'
  | 'time'
  | 'direction';

export interface InsightValue {
  quantity: Quantity;
  /** Canonical metric value (°C, km/h, hPa, mm, %, m, J/kg), a 0–1 share, degrees or epoch ms. */
  value: number;
}

/** Text with `{name}` placeholders filled from `values`. */
export interface TemplatedText {
  template: string;
  values?: Record<string, InsightValue>;
}

export interface EvidenceItem {
  label: string;
  value: InsightValue;
  /** Valid time of the value, when it refers to one moment. */
  time?: number;
  source: 'forecast' | 'ensemble';
}

export interface Insight {
  /** Rule identifier. */
  id: string;
  category: InsightCategory;
  severity: InsightSeverity;
  title: string;
  /** What is expected. */
  text: TemplatedText;
  /** Why, when the data shows a driver. Absent rather than guessed. */
  cause?: TemplatedText;
  evidence: EvidenceItem[];
  confidence: InsightConfidence;
  confidenceReasons: TemplatedText[];
  /**
   * True when the explanation interprets a pattern (e.g. "consistent with a cold front") rather
   * than restating forecast values. The UI labels these as inferred.
   */
  isInference: boolean;
  validFrom: number;
  validTo: number;
}

export interface InsightResult {
  insights: Insight[];
  provider: { id: string; label: string };
  generatedAt: number;
  /** Caveats about the analysis itself, e.g. missing ensemble data. */
  notes: TemplatedText[];
}
