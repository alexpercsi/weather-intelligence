/**
 * Limits how many tasks run at once. Open-Meteo's free API rejects bursts of parallel requests
 * from one IP with HTTP 429 "Too many concurrent requests", so all Open-Meteo calls from this
 * browser share one limiter.
 */
export function createConcurrencyLimit(maxConcurrent: number) {
  let active = 0;
  const waiting: (() => void)[] = [];

  const release = () => {
    active -= 1;
    waiting.shift()?.();
  };

  return async function limit<T>(task: () => Promise<T>): Promise<T> {
    if (active >= maxConcurrent) {
      await new Promise<void>((resolve) => waiting.push(resolve));
    }
    active += 1;
    try {
      return await task();
    } finally {
      release();
    }
  };
}

/** Shared limiter for every request to *.open-meteo.com. */
export const openMeteoLimit = createConcurrencyLimit(2);
