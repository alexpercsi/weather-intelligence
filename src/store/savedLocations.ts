import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { GeoLocation } from '@/types/domain';
import { isSamePlace } from '@/utils/places';

import { sanitizeLocation } from './preferences';

const MAX_SAVED = 20;

interface SavedLocationsState {
  saved: GeoLocation[];
  /** Saves the place, or removes it if it is already saved. */
  toggleSaved: (location: GeoLocation) => void;
  removeSaved: (id: string) => void;
}

/** Places the user starred, in the order they were saved. Stored in this browser only. */
export const useSavedLocations = create<SavedLocationsState>()(
  persist(
    (set) => ({
      saved: [],
      toggleSaved: (location) =>
        set((state) =>
          state.saved.some((item) => isSamePlace(item, location))
            ? { saved: state.saved.filter((item) => !isSamePlace(item, location)) }
            : { saved: [...state.saved, location].slice(-MAX_SAVED) },
        ),
      removeSaved: (id) =>
        set((state) => ({ saved: state.saved.filter((item) => item.id !== id) })),
    }),
    {
      name: 'wi:saved-locations',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ saved }) => ({ saved }),
      merge: (persisted, current) => {
        const raw = (persisted as { saved?: unknown } | undefined)?.saved;
        const saved = Array.isArray(raw)
          ? raw.map(sanitizeLocation).filter((item) => item !== null)
          : [];
        return { ...current, saved: saved.slice(-MAX_SAVED) };
      },
    },
  ),
);

/** Whether a place is saved (matching by id or ~1 km proximity). */
export function useIsSaved(location: GeoLocation | null): boolean {
  return useSavedLocations((state) =>
    location ? state.saved.some((item) => isSamePlace(item, location)) : false,
  );
}
