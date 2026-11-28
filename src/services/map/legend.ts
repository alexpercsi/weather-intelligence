import { getColor, getColorScale } from '@openmeteo/weather-map-layer';

import type { WeatherLayerDefinition } from './weatherLayers';

export interface LegendGradient {
  /** CSS linear-gradient sampled from the same colour function that renders the tiles. */
  css: string;
  /** Tick values in the layer's source unit, positioned 0–1 along the bar. */
  ticks: { value: number; position: number }[];
}

const SAMPLES = 64;

function niceTicks(min: number, max: number): number[] {
  const span = max - min;
  const step = span >= 100 ? 25 : span > 60 ? 15 : span > 25 ? 10 : 5;
  const ticks: number[] = [];
  for (let value = Math.ceil(min / step) * step; value <= max; value += step) ticks.push(value);
  return ticks;
}

/**
 * Builds the legend for a layer by sampling the plugin's own colour scale (with colour blending,
 * as the tiles are requested), so the legend always matches the map exactly.
 */
export function buildLegend(layer: WeatherLayerDefinition, isDark: boolean): LegendGradient {
  const scale = getColorScale(layer.variable, isDark);
  const [min, max] = layer.legendRange;
  const stops: string[] = [];
  for (let index = 0; index <= SAMPLES; index += 1) {
    const value = min + ((max - min) * index) / SAMPLES;
    const [r, g, b, a] = getColor(scale, value, true);
    // Keep near-transparent ends visible in the legend, which has no map underneath.
    stops.push(
      `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${Math.max(a, 0.25)}) ${((index / SAMPLES) * 100).toFixed(1)}%`,
    );
  }
  return {
    css: `linear-gradient(to right, ${stops.join(', ')})`,
    ticks: niceTicks(min, max).map((value) => ({ value, position: (value - min) / (max - min) })),
  };
}
