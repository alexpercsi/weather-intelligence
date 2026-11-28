import type { ResolvedTheme } from '@/theme/theme';

/**
 * Base map tile providers. OpenFreeMap serves OpenStreetMap-based vector tiles with no API key
 * and no usage limits (https://openfreemap.org). Add another provider here to switch.
 */
export interface BaseMapProvider {
  id: string;
  name: string;
  styles: Record<ResolvedTheme, string>;
  attribution: string;
}

export const OPENFREEMAP: BaseMapProvider = {
  id: 'openfreemap',
  name: 'OpenFreeMap',
  styles: {
    light: 'https://tiles.openfreemap.org/styles/positron',
    dark: 'https://tiles.openfreemap.org/styles/dark',
  },
  attribution:
    '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
};

export const BASE_MAP: BaseMapProvider = OPENFREEMAP;
