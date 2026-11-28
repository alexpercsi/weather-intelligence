import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';

import { isRetryableError } from '@/services/http/errors';

const HOUR_MS = 3_600_000;

/**
 * Bump when the shape of cached data changes (e.g. the Forecast domain type), so stale caches
 * from older builds are discarded instead of breaking the UI.
 */
const CACHE_VERSION = 'v1';

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: {
      /** Persist this query's data to localStorage so it survives reloads and offline use. */
      persist?: boolean;
    };
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry network failures, timeouts and 5xx twice with backoff; never retry 4xx or 429.
      retry: (failureCount, error) => failureCount < 2 && isRetryableError(error),
      retryDelay: (attempt) => Math.min(1_000 * 2 ** attempt, 8_000),
      staleTime: 60_000,
      gcTime: 24 * HOUR_MS,
    },
  },
});

function getLocalStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined; // Storage disabled: the persister becomes a no-op.
  }
}

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: createSyncStoragePersister({
    storage: getLocalStorage(),
    key: 'wi:query-cache',
    throttleTime: 2_000,
  }),
  maxAge: 24 * HOUR_MS,
  buster: CACHE_VERSION,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      query.state.status === 'success' && query.meta?.persist === true,
  },
};
