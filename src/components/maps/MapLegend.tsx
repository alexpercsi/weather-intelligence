import { useMemo } from 'react';

import { useFormatters } from '@/hooks/useFormatters';
import { cn } from '@/lib/utils';
import { buildLegend } from '@/services/map/legend';
import type { WeatherLayerDefinition } from '@/services/map/weatherLayers';

import { formatLayerParts, formatLayerValue } from './layerValue';

interface MapLegendProps {
  layer: WeatherLayerDefinition;
  isDark: boolean;
  className?: string;
}

export function MapLegend({ layer, isDark, className }: MapLegendProps) {
  const format = useFormatters();
  const legend = useMemo(() => buildLegend(layer, isDark), [layer, isDark]);
  const unitLabel = formatLayerParts(layer, layer.legendRange[0], format)?.unit ?? '';

  return (
    <figure
      className={cn('glass flex w-full flex-col gap-1.5 rounded-xl px-3 py-2 shadow-sm', className)}
    >
      <figcaption className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold">{layer.label}</span>
        <span className="text-muted-foreground">{unitLabel}</span>
      </figcaption>
      <div
        role="img"
        aria-label={`Colour scale for ${layer.label.toLowerCase()} from ${formatLayerValue(layer, layer.legendRange[0], format)} to ${formatLayerValue(layer, layer.legendRange[1], format)}`}
        className="h-2.5 rounded-full ring-1 ring-border"
        style={{ backgroundImage: legend.css }}
      />
      <div aria-hidden className="relative h-4 text-[10px] text-muted-foreground tabular-nums">
        {legend.ticks.map(({ value, position }) => (
          <span
            key={value}
            className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
            style={{ left: `${position * 100}%` }}
          >
            {formatLayerParts(layer, value, format)?.value}
          </span>
        ))}
      </div>
    </figure>
  );
}
