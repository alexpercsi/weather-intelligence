import { CloudAlert, LoaderCircle } from 'lucide-react';

import { PageTitle } from '@/components/common/PageTitle';
import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { formatLayerValue } from '@/components/maps/layerValue';
import { MapLegend } from '@/components/maps/MapLegend';
import { LayerControls } from '@/components/maps/LayerControls';
import { PointPanel } from '@/components/maps/PointPanel';
import { TimeSlider } from '@/components/maps/TimeSlider';
import { WeatherMapView, type HoverValue } from '@/components/maps/WeatherMapView';
import { useFormatters } from '@/hooks/useFormatters';
import { useMapModelRun } from '@/hooks/useMapModelRun';
import { useNow } from '@/hooks/useNow';
import { useResolvedTheme } from '@/hooks/useResolvedTheme';
import { useSelectedLocation } from '@/hooks/useSelectedLocation';
import { describeError } from '@/services/http/errors';
import {
  isLayerAvailable,
  isWeatherLayerId,
  layerUrl,
  MAP_MODEL,
  nearestValidTimeIndex,
  WEATHER_LAYER_IDS,
  WEATHER_LAYERS,
  type WeatherLayerId,
} from '@/services/map/weatherLayers';
import type { Coordinates } from '@/types/domain';
import { LOCATION_PARAM_KEYS, pickLocationSearch } from '@/utils/locationParams';
import { compassPoint } from '@/utils/wind';

const EUROPE: Coordinates = { latitude: 48, longitude: 12 };

export function WeatherMapPage() {
  const now = useNow();
  const theme = useResolvedTheme();
  const format = useFormatters();
  const [searchParams, setSearchParams] = useSearchParams();
  const { location, origin, isResolvingName, selectLocation } = useSelectedLocation();
  const runQuery = useMapModelRun();
  const run = runQuery.data;

  const layerId: WeatherLayerId = isWeatherLayerId(searchParams.get('layer'))
    ? (searchParams.get('layer') as WeatherLayerId)
    : 'temperature';
  const layer = WEATHER_LAYERS[layerId];

  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const [hover, setHover] = useState<HoverValue | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [layerError, setLayerError] = useState<string | null>(null);

  const timeIndex = run
    ? Math.min(chosenIndex ?? nearestValidTimeIndex(run, now), run.validTimes.length - 1)
    : 0;
  const validTime = run?.validTimes[timeIndex];

  const unavailable = useMemo(
    () =>
      new Set(
        run ? WEATHER_LAYER_IDS.filter((id) => !isLayerAvailable(WEATHER_LAYERS[id], run)) : [],
      ),
    [run],
  );
  const isDark = theme === 'dark';
  const canShowLayer = run !== undefined && validTime !== undefined && !unavailable.has(layerId);
  const rasterUrl = canShowLayer ? layerUrl(layer, run, validTime, { isDark }) : null;
  const arrowsUrl =
    canShowLayer && layer.hasArrows
      ? layerUrl(layer, run, validTime, { isDark, isArrows: true })
      : null;

  // The panel shows only a point picked here or via search (URL), not a remembered fallback.
  const selectedPoint = origin === 'url' ? location : null;
  const [initialCenter] = useState<Coordinates>(() => location ?? EUROPE);

  const setLayer = (next: WeatherLayerId) =>
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        params.set('layer', next);
        return params;
      },
      { replace: true },
    );

  const clearSelection = () =>
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      for (const key of LOCATION_PARAM_KEYS) params.delete(key);
      return params;
    });

  const onSelectPoint = useCallback(
    ({ latitude, longitude }: Coordinates) =>
      selectLocation({ latitude, longitude, name: '', source: 'map' }),
    [selectLocation],
  );

  return (
    <div className="relative flex-1 overflow-hidden">
      <PageTitle title={selectedPoint ? `Weather map · ${selectedPoint.name}` : 'Weather map'} />
      <h1 className="sr-only">Weather map</h1>
      <WeatherMapView
        theme={theme}
        rasterUrl={rasterUrl}
        arrowsUrl={arrowsUrl}
        selected={selectedPoint}
        shouldFollowSelection
        initialCenter={initialCenter}
        initialZoom={location ? 5.5 : 3.6}
        onSelectPoint={onSelectPoint}
        onHoverValue={setHover}
        onLoadingChange={setIsLoading}
        onLayerError={setLayerError}
        className="absolute inset-0"
      />

      {/* Top: layer switcher and status. */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start gap-2">
        <div className="pointer-events-auto max-w-full overflow-x-auto">
          <LayerControls value={layerId} onChange={setLayer} unavailable={unavailable} />
        </div>
        {isLoading || runQuery.isPending ? (
          <span
            role="status"
            className="glass pointer-events-auto flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs"
          >
            <LoaderCircle
              aria-hidden
              className="size-3.5 animate-spin motion-reduce:animate-none"
            />
            Loading weather data…
          </span>
        ) : null}
        {runQuery.isError || layerError ? (
          <span
            role="alert"
            className="glass pointer-events-auto flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-destructive"
          >
            <CloudAlert aria-hidden className="size-3.5" />
            {layerError ??
              `${describeError(runQuery.error, 'The map data service').title}. The base map still works.`}
          </span>
        ) : null}
      </div>

      {/* Value under the cursor (desktop). */}
      {hover ? (
        <div
          aria-hidden
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[130%] rounded-md bg-popover px-2 py-1 text-xs font-medium text-popover-foreground shadow-md tabular-nums"
          style={{ left: hover.x, top: hover.y }}
        >
          {formatLayerValue(layer, hover.value, format)}
          {hover.direction !== undefined ? ` from ${compassPoint(hover.direction)}` : ''}
        </div>
      ) : null}

      {/* Bottom-left: time and legend. */}
      {/* Right inset on phones leaves room for the map attribution button. */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-11 flex flex-col gap-2 sm:right-auto sm:w-96">
        {run && validTime !== undefined ? (
          <TimeSlider
            run={run}
            index={timeIndex}
            onChange={setChosenIndex}
            now={now}
            modelLabel={MAP_MODEL.label}
            className="pointer-events-auto"
          />
        ) : null}
        <MapLegend layer={layer} isDark={isDark} className="pointer-events-auto" />
        <p className="glass pointer-events-auto hidden rounded-lg px-2 py-1 text-[10px] text-muted-foreground sm:block">
          {layer.note}
        </p>
      </div>

      {/* Selected point: right column on desktop, above the controls on mobile. */}
      {selectedPoint && validTime !== undefined ? (
        <PointPanel
          location={selectedPoint}
          isResolvingName={isResolvingName}
          time={validTime}
          now={now}
          dashboardSearch={pickLocationSearch(searchParams)}
          onClose={clearSelection}
          className="absolute inset-x-3 top-16 z-10 max-h-[40%] overflow-y-auto sm:left-auto sm:right-14 sm:top-3 sm:w-80 sm:max-h-[calc(100%-1.5rem)]"
        />
      ) : null}
    </div>
  );
}
