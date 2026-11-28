import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { Page, Route } from '@playwright/test';

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(resolve(process.cwd(), 'src/test/fixtures', name), 'utf8'));

const forecastFixture = fixture('open-meteo-forecast-cluj.json') as { current: { time: number } };

/** The fixture's "current" time; tests pin the browser clock here so "now" is inside the data. */
export const FIXTURE_NOW_MS = forecastFixture.current.time * 1000 + 5 * 60_000;

export const CLUJ = {
  name: 'Cluj-Napoca',
  latitude: 46.7694,
  longitude: 23.59,
  query: '/?lat=46.7694&lon=23.5900&name=Cluj-Napoca&region=Cluj&country=Romania&cc=RO',
};

/** Test-only suggestion payload in the documented Open-Meteo geocoding response shape. */
const SUGGESTIONS = {
  results: [
    {
      id: 681290,
      name: 'Cluj-Napoca',
      latitude: 46.76667,
      longitude: 23.6,
      country_code: 'RO',
      country: 'Romania',
      admin1: 'Cluj',
      timezone: 'Europe/Bucharest',
    },
  ],
};

export interface MockOptions {
  /** Make the forecast endpoint fail with this HTTP status. */
  forecastStatus?: number;
}

export interface ApiCalls {
  forecast: number;
  suggestions: number;
  nominatim: number;
}

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** Mocks every external API and pins the clock. Returns live request counters. */
export async function mockApis(page: Page, options: MockOptions = {}): Promise<ApiCalls> {
  const calls: ApiCalls = { forecast: 0, suggestions: 0, nominatim: 0 };
  await page.clock.install({ time: FIXTURE_NOW_MS });

  await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
    calls.forecast += 1;
    if (options.forecastStatus) {
      return json(route, { error: true, reason: 'Mocked failure' }, options.forecastStatus);
    }
    return json(route, forecastFixture);
  });
  await page.route('https://geocoding-api.open-meteo.com/**', (route) => {
    calls.suggestions += 1;
    return json(route, SUGGESTIONS);
  });
  await page.route('**/nominatim/search**', (route) => {
    calls.nominatim += 1;
    return json(route, fixture('nominatim-search.json'));
  });
  await page.route('**/nominatim/reverse**', (route) => {
    calls.nominatim += 1;
    return json(route, fixture('nominatim-reverse.json'));
  });
  return calls;
}
