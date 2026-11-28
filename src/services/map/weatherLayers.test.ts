import { describe, expect, it } from 'vitest';

import { ResponseFormatError } from '@/services/http/errors';
import runFixture from '@/test/fixtures/om-ecmwf-ifs-latest.json';

import { buildLegend } from './legend';
import {
  isLayerAvailable,
  layerUrl,
  mapModelRun,
  nearestValidTimeIndex,
  omFilePath,
  toCanonicalValue,
  WEATHER_LAYERS,
} from './weatherLayers';

const run = mapModelRun(runFixture, 'ecmwf_ifs');

describe('mapModelRun (recorded latest.json)', () => {
  it('parses run and valid times as UTC instants, ascending', () => {
    expect(run.referenceTime).toBe(Date.parse('2026-11-28T06:00:00Z'));
    expect(run.validTimes).toHaveLength(runFixture.valid_times.length);
    expect(run.validTimes[0]).toBe(Date.UTC(2026, 10, 28, 6));
    expect([...run.validTimes].sort((a, b) => a - b)).toEqual(run.validTimes);
  });

  it('rejects metadata without valid times or with broken dates', () => {
    expect(() => mapModelRun({ reference_time: '2026-11-28T06:00:00Z' }, 'x')).toThrow(
      ResponseFormatError,
    );
    expect(() =>
      mapModelRun({ reference_time: 'yesterday', valid_times: ['2026-11-28T06:00Z'] }, 'x'),
    ).toThrow(ResponseFormatError);
  });
});

describe('layer availability', () => {
  it('accepts stored or derivable variables', () => {
    // ECMWF stores wind components and dew point, not wind speed or relative humidity.
    expect(run.variables).not.toContain('relative_humidity_2m');
    expect(isLayerAvailable(WEATHER_LAYERS.temperature, run)).toBe(true);
    expect(isLayerAvailable(WEATHER_LAYERS.wind, run)).toBe(true);
    expect(isLayerAvailable(WEATHER_LAYERS.humidity, run)).toBe(true);
  });

  it('reports layers a run cannot provide', () => {
    const sparse = { ...run, variables: ['temperature_2m'] };
    expect(isLayerAvailable(WEATHER_LAYERS.temperature, sparse)).toBe(true);
    expect(isLayerAvailable(WEATHER_LAYERS.wind, sparse)).toBe(false);
  });
});

describe('om file URLs', () => {
  it('builds the run/valid-time path used on the S3 store', () => {
    expect(omFilePath('ecmwf_ifs', Date.UTC(2026, 10, 28, 6), Date.UTC(2026, 10, 28, 18))).toBe(
      'ecmwf_ifs/2026/11/28/0600Z/2026-11-28T1800.om',
    );
  });

  it('adds the variable, blending, dark palette and arrows parameters', () => {
    const url = layerUrl(WEATHER_LAYERS.wind, run, run.validTimes[3]!, {
      isDark: true,
      isArrows: true,
    });
    expect(url).toMatch(
      /^om:\/\/https:\/\/openmeteo\.s3\.amazonaws\.com\/data_spatial\/ecmwf_ifs\/2026\/11\/28\/0600Z\/2026-11-28T0900\.om\?/,
    );
    const params = new URLSearchParams(url.split('?')[1]);
    expect(params.get('variable')).toBe('wind_speed_10m');
    expect(params.get('dark')).toBe('true');
    expect(params.get('arrows')).toBe('true');
    expect(params.get('color_blend')).toBe('true');
  });
});

describe('time and units', () => {
  it('picks the valid time closest to now', () => {
    expect(nearestValidTimeIndex(run, Date.UTC(2026, 10, 28, 9, 20))).toBe(3);
    expect(nearestValidTimeIndex(run, 0)).toBe(0);
  });

  it('converts plugin wind speeds from m/s to km/h', () => {
    expect(toCanonicalValue(WEATHER_LAYERS.wind, 10)).toBe(36);
    expect(toCanonicalValue(WEATHER_LAYERS.temperature, -3)).toBe(-3);
  });
});

describe('buildLegend', () => {
  it('samples the plugin colour scale across the legend range with readable ticks', () => {
    const legend = buildLegend(WEATHER_LAYERS.humidity, false);
    expect(legend.css).toMatch(/^linear-gradient\(to right, rgba\(/);
    expect(legend.ticks.map((tick) => tick.value)).toEqual([0, 25, 50, 75, 100]);
    expect(legend.ticks.at(-1)?.position).toBe(1);

    const temperature = buildLegend(WEATHER_LAYERS.temperature, true);
    expect(temperature.ticks.map((tick) => tick.value)).toEqual([-30, -15, 0, 15, 30, 45]);
  });
});
