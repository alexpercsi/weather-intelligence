import { beforeEach, describe, expect, it } from 'vitest';

import type { GeoLocation } from '@/types/domain';

import { useSavedLocations } from './savedLocations';

const cluj: GeoLocation = {
  id: 'open-meteo:681290',
  name: 'Cluj-Napoca',
  country: 'Romania',
  latitude: 46.76667,
  longitude: 23.6,
  source: 'search',
};

describe('useSavedLocations', () => {
  beforeEach(() => useSavedLocations.setState({ saved: [] }));

  it('toggles a place on and off, matching nearby duplicates', () => {
    useSavedLocations.getState().toggleSaved(cluj);
    expect(useSavedLocations.getState().saved).toEqual([cluj]);

    // The same place reached via a map click (different id, ~300 m away) counts as saved.
    useSavedLocations
      .getState()
      .toggleSaved({ ...cluj, id: 'coords:46.769,23.598', latitude: 46.769, longitude: 23.598 });
    expect(useSavedLocations.getState().saved).toEqual([]);
  });

  it('persists and drops invalid stored entries', async () => {
    localStorage.setItem(
      'wi:saved-locations',
      JSON.stringify({ state: { saved: [cluj, { name: 'Broken' }] }, version: 1 }),
    );
    await useSavedLocations.persist.rehydrate();
    expect(useSavedLocations.getState().saved).toEqual([cluj]);
  });
});
