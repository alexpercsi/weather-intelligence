import type { Coordinates, DataProvider, EnsembleSummary, Forecast } from '@/types/domain';

export interface ForecastRequest extends Coordinates {
  /** Provider-specific model identifier; the provider's default when omitted. */
  model?: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

/**
 * A weather data provider. The UI talks to this interface only (through weatherService.ts), so a
 * different provider can be added without touching components.
 */
export interface WeatherProvider {
  readonly info: DataProvider;
  getForecast(request: ForecastRequest, options?: RequestOptions): Promise<Forecast>;
  /** Ensemble summary for forecast uncertainty; optional for providers without ensembles. */
  getEnsemble?(request: ForecastRequest): Promise<EnsembleSummary>;
}
