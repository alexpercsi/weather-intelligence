import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { GeoLocation } from '@/types/domain';
import { isSamePlace } from '@/utils/places';

import { sanitizeLocation } from './preferences';

const MAX_RECENT = 6;

interface RecentLocationsState {
  recent: GeoLocation[];
  addRecent: (location: GeoLocation) => void;
  removeRecent: (id: string) => void;
  clearRecent: () => void;
}

/** Recently viewed locations (most recent first), offered in search and used as a fallback. */
export const useRecentLocations = create<RecentLocationsState>()(
  persist(
    (set) => ({
      recent: [],
      addRecent: (location) =>
        set((state) => ({
          recent: [location, ...state.recent.filter((item) => !isSamePlace(item, location))].slice(
            0,
            MAX_RECENT,
          ),
        })),
      removeRecent: (id) =>
        set((state) => ({ recent: state.recent.filter((item) => item.id !== id) })),
      clearRecent: () => set({ recent: [] }),
    }),
    {
      name: 'wi:recent-locations',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ recent }) => ({ recent }),
      merge: (persisted, current) => {
        const raw = (persisted as { recent?: unknown } | undefined)?.recent;
        const recent = Array.isArray(raw)
          ? raw.map(sanitizeLocation).filter((item) => item !== null)
          : [];
        return { ...current, recent: recent.slice(0, MAX_RECENT) };
      },
    },
  ),
);
