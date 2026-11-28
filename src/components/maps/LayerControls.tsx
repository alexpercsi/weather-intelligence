import { Droplets, Thermometer, Wind, type LucideIcon } from 'lucide-react';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  WEATHER_LAYER_IDS,
  WEATHER_LAYERS,
  isWeatherLayerId,
  type WeatherLayerId,
} from '@/services/map/weatherLayers';

const ICONS: Record<WeatherLayerId, LucideIcon> = {
  temperature: Thermometer,
  wind: Wind,
  humidity: Droplets,
};

interface LayerControlsProps {
  value: WeatherLayerId;
  onChange: (layer: WeatherLayerId) => void;
  /** Layers the current model run cannot provide. */
  unavailable: ReadonlySet<WeatherLayerId>;
}

export function LayerControls({ value, onChange, unavailable }: LayerControlsProps) {
  return (
    <ToggleGroup
      type="single"
      spacing={1}
      value={value}
      aria-label="Weather layer"
      onValueChange={(next) => isWeatherLayerId(next) && onChange(next)}
      className="glass rounded-xl p-1 shadow-sm"
    >
      {WEATHER_LAYER_IDS.map((id) => {
        const Icon = ICONS[id];
        const isUnavailable = unavailable.has(id);
        return (
          <ToggleGroupItem
            key={id}
            value={id}
            disabled={isUnavailable}
            title={
              isUnavailable ? 'Not available in the current model run' : WEATHER_LAYERS[id].note
            }
            className="gap-1.5 rounded-lg px-3 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            <Icon aria-hidden className="size-4" />
            {WEATHER_LAYERS[id].label}
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}
