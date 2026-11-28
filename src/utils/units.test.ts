import { describe, expect, it } from 'vitest';

import {
  convertDistance,
  convertPrecipitation,
  convertPressure,
  convertTemperature,
  convertTemperatureDelta,
  convertWindSpeed,
} from './units';

describe('unit conversion from canonical metric', () => {
  it('converts temperature', () => {
    expect(convertTemperature(0, 'fahrenheit')).toBe(32);
    expect(convertTemperature(100, 'fahrenheit')).toBe(212);
    expect(convertTemperature(-40, 'fahrenheit')).toBe(-40);
    expect(convertTemperature(21.5, 'celsius')).toBe(21.5);
  });

  it('converts temperature differences without the offset', () => {
    expect(convertTemperatureDelta(10, 'fahrenheit')).toBe(18);
  });

  it('converts wind speed from km/h', () => {
    expect(convertWindSpeed(36, 'ms')).toBeCloseTo(10);
    expect(convertWindSpeed(1.609344, 'mph')).toBeCloseTo(1);
    expect(convertWindSpeed(1.852, 'kn')).toBeCloseTo(1);
  });

  it('converts pressure from hPa', () => {
    expect(convertPressure(1013.25, 'inHg')).toBeCloseTo(29.92, 2);
    expect(convertPressure(1013.25, 'mmHg')).toBeCloseTo(760, 0);
  });

  it('converts precipitation and distance', () => {
    expect(convertPrecipitation(25.4, 'in')).toBeCloseTo(1);
    expect(convertDistance(10_000, 'km')).toBe(10);
    expect(convertDistance(1609.344, 'mi')).toBeCloseTo(1);
  });
});
