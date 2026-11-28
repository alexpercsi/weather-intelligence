/**
 * Serialises async tasks so that consecutive task starts are at least `minIntervalMs` apart.
 * Used to keep this browser well under Nominatim's 1 request/s limit; nginx enforces the
 * application-wide limit on top.
 */
export function createThrottle(minIntervalMs: number, now: () => number = Date.now) {
  let nextStart = 0;
  let queue: Promise<unknown> = Promise.resolve();

  const wait = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason);
        return;
      }
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      const onAbort = () => {
        clearTimeout(timer);
        reject(signal?.reason);
      };
      signal?.addEventListener('abort', onAbort, { once: true });
    });

  return function schedule<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    const run = async () => {
      const delay = Math.max(0, nextStart - now());
      if (delay > 0) await wait(delay, signal);
      if (signal?.aborted) throw signal.reason;
      nextStart = now() + minIntervalMs;
      return task();
    };
    const result = queue.then(run, run);
    // Keep the chain alive regardless of this task's outcome.
    queue = result.catch(() => undefined);
    return result;
  };
}
