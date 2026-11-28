import { toCanonicalValue, type WeatherLayerDefinition } from '@/services/map/weatherLayers';
import { joinValue, type FormattedValue, type Formatters } from '@/utils/format';

/** A plugin value (in the layer's source unit) in the user's preferred units. */
export function formatLayerParts(
  layer: WeatherLayerDefinition,
  value: number,
  format: Formatters,
): FormattedValue | null {
  const canonical = toCanonicalValue(layer, value);
  if (layer.quantity === 'temperature') return format.temperature(canonical);
  if (layer.quantity === 'windSpeed') return format.windSpeed(canonical);
  return format.percent(canonical);
}

export function formatLayerValue(
  layer: WeatherLayerDefinition,
  value: number,
  format: Formatters,
): string {
  const parts = formatLayerParts(layer, value, format);
  return parts ? joinValue(parts) : '';
}
