import { HttpError, NetworkError, ResponseFormatError, TimeoutError, isAbortError } from './errors';

export interface FetchJsonOptions {
  /** Cancels the request (TanStack Query passes one per query). */
  signal?: AbortSignal;
  /** Fails with TimeoutError after this many milliseconds. Default 12 s. */
  timeoutMs?: number;
  headers?: Record<string, string>;
}

const DEFAULT_TIMEOUT_MS = 12_000;

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds;
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, Math.round((date - Date.now()) / 1000));
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null) {
      // Open-Meteo: { error: true, reason: "..." }; Nominatim: { error: { message } } or { error: "..." }
      const record = body as Record<string, unknown>;
      if (typeof record.reason === 'string') return record.reason;
      if (typeof record.error === 'string') return record.error;
      const nested = record.error as Record<string, unknown> | undefined;
      if (nested && typeof nested.message === 'string') return nested.message;
    }
  } catch {
    // Not JSON: fall through to the status text.
  }
  return response.statusText || `HTTP ${response.status}`;
}

/**
 * GETs a URL and parses JSON, converting every failure into a typed error from ./errors.
 * An abort from the caller's signal is re-thrown unchanged so TanStack Query can recognise it.
 */
export async function fetchJson<T = unknown>(
  url: string | URL,
  { signal, timeoutMs = DEFAULT_TIMEOUT_MS, headers }: FetchJsonOptions = {},
): Promise<T> {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  let response: Response;
  try {
    response = await fetch(url, {
      signal: combinedSignal,
      headers: { Accept: 'application/json', ...headers },
    });
  } catch (error) {
    if (signal?.aborted) throw signal.reason ?? error;
    if (timeoutSignal.aborted || (error instanceof DOMException && error.name === 'TimeoutError')) {
      throw new TimeoutError(timeoutMs);
    }
    if (isAbortError(error)) throw error;
    throw new NetworkError(undefined, { cause: error });
  }

  if (!response.ok) {
    throw new HttpError(
      response.status,
      await readErrorMessage(response),
      parseRetryAfter(response.headers.get('Retry-After')),
    );
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new ResponseFormatError('The response was not valid JSON');
  }
}
