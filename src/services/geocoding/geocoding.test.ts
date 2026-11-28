import { afterEach, describe, expect, it, vi } from 'vitest';

import reverseFixture from '@/test/fixtures/nominatim-reverse.json';
import searchFixture from '@/test/fixtures/nominatim-search.json';

import { mapNominatimPlace, reverseNominatim, roundForReverse } from './nominatim';
import { mapOpenMeteoPlace } from './openMeteoGeocoding';
import { createThrottle } from './throttle';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Open-Meteo geocoding mapping', () => {
  it('maps a documented result', () => {
    expect(
      mapOpenMeteoPlace({
        id: 681290,
        name: 'Cluj-Napoca',
        latitude: 46.76667,
        longitude: 23.6,
        country_code: 'RO',
        country: 'Romania',
        admin1: 'Cluj',
        timezone: 'Europe/Bucharest',
      }),
    ).toEqual({
      id: 'open-meteo:681290',
      name: 'Cluj-Napoca',
      region: 'Cluj',
      country: 'Romania',
      countryCode: 'RO',
      latitude: 46.76667,
      longitude: 23.6,
      timezone: 'Europe/Bucharest',
      source: 'search',
    });
  });

  it('skips results without coordinates', () => {
    expect(mapOpenMeteoPlace({ id: 1, name: 'Nowhere' })).toBeNull();
  });
});

describe('Nominatim mapping (recorded responses)', () => {
  it('maps a search result', () => {
    const place = mapNominatimPlace(searchFixture[0], 'nominatim');
    expect(place).toMatchObject({
      name: 'Cluj-Napoca',
      region: 'Cluj',
      country: 'Romania',
      countryCode: 'RO',
      latitude: 46.769379,
      longitude: 23.5899542,
      source: 'nominatim',
    });
    expect(place?.id).toBe('osm:relation:3277038');
  });

  it('keeps the clicked coordinates when reverse geocoding', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(reverseFixture));
    const place = await reverseNominatim({ latitude: 46.77012, longitude: 23.59034 });
    expect(place).toMatchObject({
      name: 'Cluj-Napoca',
      latitude: 46.77012,
      longitude: 23.59034,
      source: 'map',
    });
    const [url] = vi.mocked(fetch).mock.calls[0]!;
    expect(String(url)).toMatch(/^\/nominatim\/reverse\?lat=46\.77&lon=23\.59&format=jsonv2/);
  });

  it('returns null where Nominatim finds nothing (e.g. open sea)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ error: 'Unable to geocode' }));
    await expect(reverseNominatim({ latitude: 0, longitude: -30 })).resolves.toBeNull();
  });

  it('rounds reverse-geocoding coordinates to ~110 m for cache hits', () => {
    expect(roundForReverse(46.769379)).toBe(46.769);
    expect(roundForReverse(-0.0004)).toBe(-0);
  });
});

describe('createThrottle', () => {
  it('spaces task starts by the minimum interval', async () => {
    vi.useFakeTimers();
    const schedule = createThrottle(1_000);
    const starts: number[] = [];
    const task = () => {
      starts.push(Date.now());
      return Promise.resolve();
    };

    const all = Promise.all([schedule(task), schedule(task), schedule(task)]);
    await vi.advanceTimersByTimeAsync(3_000);
    await all;
    expect(starts).toHaveLength(3);
    expect(starts[1]! - starts[0]!).toBeGreaterThanOrEqual(1_000);
    expect(starts[2]! - starts[1]!).toBeGreaterThanOrEqual(1_000);
  });

  it('rejects a waiting task when its signal aborts, without blocking later tasks', async () => {
    const schedule = createThrottle(50);
    await schedule(() => Promise.resolve('first'));
    const controller = new AbortController();
    const aborted = schedule(() => Promise.resolve('never'), controller.signal);
    controller.abort();
    await expect(aborted).rejects.toBeDefined();
    await expect(schedule(() => Promise.resolve('next'))).resolves.toBe('next');
  });
});
