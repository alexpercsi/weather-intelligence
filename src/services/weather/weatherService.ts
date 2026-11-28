/**
 * Entry point for weather data. Hooks and components import from here, never from a provider
 * module directly, so swapping or adding providers stays a one-file change.
 */
import { openMeteoProvider } from './openMeteo/client';
import { roundCoordinate } from './openMeteo/params';
import type { WeatherProvider } from './types';

export const weatherProvider: WeatherProvider = openMeteoProvider;

export { roundCoordinate };
export type { ForecastRequest, WeatherProvider } from './types';
