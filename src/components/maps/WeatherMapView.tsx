import {
  BrowserBlockCache,
  defaultOmProtocolSettings,
  getValueFromLatLong,
  omProtocol,
  updateCurrentBounds,
  type Bounds,
} from '@openmeteo/weather-map-layer';
import * as maplibregl from 'maplibre-gl';
import type {
  Map as MapLibreMap,
  MapMouseEvent,
  RasterTileSource,
  VectorTileSource,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre resolves its worker relative to its own module, which breaks once bundled. Let Vite
// bundle the (self-contained) worker and hand MapLibre its URL instead.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { BASE_MAP } from '@/services/map/baseMaps';
import { MAP_MODEL } from '@/services/map/weatherLayers';
import type { ResolvedTheme } from '@/theme/theme';
import type { Coordinates } from '@/types/domain';

const RASTER_ID = 'wx-field';
const ARROWS_ID = 'wx-arrows';

let isMapLibreReady = false;

/**
 * One-time MapLibre setup: the worker URL and the om:// protocol (the plugin keeps its file
 * cache across map instances).
 */
function setUpMapLibre(): void {
  if (isMapLibreReady) return;
  maplibregl.setWorkerUrl(maplibreWorkerUrl);
  const settings = {
    ...defaultOmProtocolSettings,
    // Keep a few decoded fields in memory: raster + arrows, plus the previous time step while
    // the next one loads.
    maxStatesWithData: 4,
    fileReaderConfig: {
      ...defaultOmProtocolSettings.fileReaderConfig,
      // Downloaded file blocks persist in the browser's Cache Storage, so revisits and nearby
      // time steps load quickly. Capped well below typical browser quotas.
      cache: new BrowserBlockCache({
        cacheName: 'wi-om-blocks',
        blockSize: 512 * 1024,
        maxBytes: 300 * 1024 * 1024,
        maxConcurrentFetches: 8,
      }),
    },
  };
  maplibregl.addProtocol('om', (params, abortController) =>
    omProtocol(params, abortController, settings),
  );
  isMapLibreReady = true;
}

/** Tells the plugin which area is visible, so it reads only that window of the global field. */
function syncDataWindow(map: MapLibreMap): void {
  const bounds = map.getBounds();
  updateCurrentBounds([
    bounds.getWest(),
    bounds.getSouth(),
    bounds.getEast(),
    bounds.getNorth(),
  ] as Bounds);
}

function firstSymbolLayerId(map: MapLibreMap): string | undefined {
  return map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id;
}

export interface HoverValue {
  x: number;
  y: number;
  /** In the layer's source unit (see WeatherLayerDefinition.sourceUnit). */
  value: number;
  direction?: number;
}

interface WeatherMapViewProps {
  theme: ResolvedTheme;
  /** om:// URL of the raster field, or null to show only the base map. */
  rasterUrl: string | null;
  /** om:// URL of the direction-arrow vector tiles, or null. */
  arrowsUrl: string | null;
  selected: Coordinates | null;
  /** Fly to the selected point when it changes (e.g. after a search). */
  shouldFollowSelection: boolean;
  initialCenter: Coordinates;
  initialZoom: number;
  onSelectPoint: (coordinates: Coordinates) => void;
  onHoverValue: (hover: HoverValue | null) => void;
  onLoadingChange: (isLoading: boolean) => void;
  onLayerError: (message: string | null) => void;
  className?: string;
}

export function WeatherMapView({
  theme,
  rasterUrl,
  arrowsUrl,
  selected,
  shouldFollowSelection,
  initialCenter,
  initialZoom,
  onSelectPoint,
  onHoverValue,
  onLoadingChange,
  onLayerError,
  className,
}: WeatherMapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  // Incremented on every base-style load; custom layers must be re-added after each one.
  const [styleVersion, setStyleVersion] = useState(0);
  const styleUrlRef = useRef(BASE_MAP.styles[theme]);

  // Latest props for map event handlers, which are registered once.
  const latest = useRef({
    rasterUrl,
    arrowsUrl,
    theme,
    onSelectPoint,
    onHoverValue,
    onLoadingChange,
    onLayerError,
  });
  useLayoutEffect(() => {
    latest.current = {
      rasterUrl,
      arrowsUrl,
      theme,
      onSelectPoint,
      onHoverValue,
      onLoadingChange,
      onLayerError,
    };
  });
  const appliedUrls = useRef<Record<string, string | null>>({});

  // Create the map once.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    setUpMapLibre();

    const map = new maplibregl.Map({
      container,
      style: styleUrlRef.current,
      center: [initialCenter.longitude, initialCenter.latitude],
      zoom: initialZoom,
      minZoom: 1,
      maxZoom: 12,
      attributionControl: { compact: true, customAttribution: MAP_MODEL.attribution },
      dragRotate: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    const isNarrow = window.matchMedia?.('(max-width: 639px)').matches ?? false;
    // On phones the bottom of the map is taken by the time slider and legend.
    if (!isNarrow) map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
    mapRef.current = map;
    syncDataWindow(map);
    map.on('moveend', () => syncDataWindow(map));

    map.on('style.load', () => {
      // A new base style wipes custom sources; the sync effect re-adds them.
      appliedUrls.current = {};
      setStyleVersion((version) => version + 1);
    });
    map.once('load', () => {
      // Compact attribution starts expanded; collapse it on phones (the "i" button reopens it).
      if (isNarrow) {
        container
          .querySelector('.maplibregl-ctrl-attrib')
          ?.classList.remove('maplibregl-compact-show');
      }
    });
    // The OpenFreeMap dark style references a few icons its sprite lacks; use a blank image
    // instead of logging a warning for each.
    map.on('styleimagemissing', (event) => {
      if (!map.hasImage(event.id)) {
        map.addImage(event.id, { width: 1, height: 1, data: new Uint8Array(4) });
      }
    });
    map.on('click', (event: MapMouseEvent) => {
      latest.current.onSelectPoint({ latitude: event.lngLat.lat, longitude: event.lngLat.lng });
    });
    map.on('sourcedataloading', (event) => {
      if (event.sourceId === RASTER_ID || event.sourceId === ARROWS_ID)
        latest.current.onLoadingChange(true);
    });
    map.on('idle', () => latest.current.onLoadingChange(false));
    map.on('error', (event) => {
      const sourceId = (event as { sourceId?: string }).sourceId;
      if (sourceId === RASTER_ID || sourceId === ARROWS_ID) {
        console.error('Weather layer error', event.error);
        latest.current.onLayerError('The weather layer could not be loaded.');
      }
    });

    // Value under the cursor, read from the same decoded field the tiles are drawn from.
    let frame = 0;
    const canHover = window.matchMedia?.('(hover: hover)').matches ?? false;
    const onMove = (event: MapMouseEvent) => {
      if (!canHover) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const url = latest.current.rasterUrl;
        if (!url) return;
        getValueFromLatLong(event.lngLat.lat, event.lngLat.lng, url, map.getZoom())
          .then(({ value, direction }) => {
            latest.current.onHoverValue(
              Number.isFinite(value)
                ? { x: event.point.x, y: event.point.y, value, direction }
                : null,
            );
          })
          .catch(() => latest.current.onHoverValue(null));
      });
    };
    map.on('mousemove', onMove);
    map.on('mouseout', () => {
      cancelAnimationFrame(frame);
      latest.current.onHoverValue(null);
    });

    return () => {
      cancelAnimationFrame(frame);
      markerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // The map is created once; later prop changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Base map style follows the theme.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const styleUrl = BASE_MAP.styles[theme];
    if (styleUrlRef.current === styleUrl) return;
    styleUrlRef.current = styleUrl;
    map.setStyle(styleUrl);
  }, [theme]);

  // Weather sources and layers.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleVersion === 0) return;
    const beforeId = firstSymbolLayerId(map);
    onLayerError(null);

    const syncSource = (id: string, type: 'raster' | 'vector', url: string | null) => {
      const existing = map.getSource(id);
      if (!url) {
        if (map.getLayer(id)) map.removeLayer(id);
        if (existing) map.removeSource(id);
        appliedUrls.current[id] = null;
        return;
      }
      if (existing) {
        if (appliedUrls.current[id] !== url) {
          (existing as RasterTileSource | VectorTileSource).setUrl(url);
          appliedUrls.current[id] = url;
        }
        return;
      }
      map.addSource(id, { type, url });
      appliedUrls.current[id] = url;
      if (type === 'raster') {
        map.addLayer(
          {
            id,
            type: 'raster',
            source: id,
            paint: { 'raster-opacity': 0.78, 'raster-fade-duration': 150 },
          },
          beforeId,
        );
      } else {
        map.addLayer(
          {
            id,
            type: 'line',
            source: id,
            'source-layer': 'wind-arrows',
            paint: {
              'line-color': theme === 'dark' ? 'rgba(255,255,255,0.75)' : 'rgba(15,23,42,0.6)',
              'line-width': 1.4,
            },
          },
          beforeId,
        );
      }
    };

    syncSource(RASTER_ID, 'raster', rasterUrl);
    syncSource(ARROWS_ID, 'vector', arrowsUrl);
  }, [styleVersion, rasterUrl, arrowsUrl, theme, onLayerError]);

  // Selected point marker, and fly there when it was chosen elsewhere (e.g. search).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!selected) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    const lngLat: [number, number] = [selected.longitude, selected.latitude];
    if (!markerRef.current) {
      const element = document.createElement('div');
      element.className =
        'size-4 rounded-full border-2 border-white bg-primary shadow-[0_0_0_4px_color-mix(in_oklch,var(--primary)_35%,transparent)]';
      element.setAttribute('aria-hidden', 'true');
      markerRef.current = new maplibregl.Marker({ element }).setLngLat(lngLat).addTo(map);
    } else {
      markerRef.current.setLngLat(lngLat);
    }
    if (shouldFollowSelection && !map.getBounds().contains(lngLat)) {
      map.flyTo({ center: lngLat, zoom: Math.max(map.getZoom(), 5.5), essential: false });
    }
  }, [selected, shouldFollowSelection]);

  // MapLibre's stylesheet forces position: relative on its container, so positioning classes
  // go on a wrapper and the map fills it.
  return (
    <div className={className}>
      <div
        ref={containerRef}
        role="application"
        aria-label="Weather map. Drag to pan, scroll or use the zoom buttons to zoom, click to select a point."
        className="h-full w-full"
      />
    </div>
  );
}
