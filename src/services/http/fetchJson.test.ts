import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  HttpError,
  NetworkError,
  ResponseFormatError,
  TimeoutError,
  isRetryableError,
} from './errors';
import { fetchJson } from './fetchJson';

function mockFetch(
  implementation: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(implementation);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('fetchJson', () => {
  it('returns parsed JSON', async () => {
    mockFetch(async () => Response.json({ ok: 1 }));
    await expect(fetchJson('https://example.test')).resolves.toEqual({ ok: 1 });
  });

  it('turns HTTP errors into HttpError with the provider message and Retry-After', async () => {
    mockFetch(
      async () =>
        new Response(JSON.stringify({ reason: 'Too many concurrent requests', error: true }), {
          status: 429,
          headers: { 'Retry-After': '30' },
        }),
    );
    const error = await fetchJson('https://example.test').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({
      status: 429,
      message: 'Too many concurrent requests',
      retryAfterSeconds: 30,
    });
    expect((error as HttpError).isRateLimited).toBe(true);
    expect(isRetryableError(error)).toBe(false);
  });

  it('marks server errors as retryable', async () => {
    mockFetch(async () => new Response('oops', { status: 503, statusText: 'Service Unavailable' }));
    const error = await fetchJson('https://example.test').catch((caught: unknown) => caught);
    expect(error).toMatchObject({ status: 503, message: 'Service Unavailable' });
    expect(isRetryableError(error)).toBe(true);
  });

  it('turns connection failures into NetworkError', async () => {
    mockFetch(async () => {
      throw new TypeError('Failed to fetch');
    });
    const error = await fetchJson('https://example.test').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(NetworkError);
    expect(isRetryableError(error)).toBe(true);
  });

  it('times out with TimeoutError', async () => {
    mockFetch(
      (_, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    const error = await fetchJson('https://example.test', { timeoutMs: 20 }).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(TimeoutError);
  });

  it('re-throws caller aborts unchanged so the query layer can ignore them', async () => {
    mockFetch(
      (_, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    const controller = new AbortController();
    const pending = fetchJson('https://example.test', { signal: controller.signal });
    controller.abort();
    const error = await pending.catch((caught: unknown) => caught);
    // jsdom and Node have separate DOMException classes, so compare by name.
    expect((error as Error).name).toBe('AbortError');
  });

  it('rejects invalid JSON with ResponseFormatError', async () => {
    mockFetch(async () => new Response('<html>', { status: 200 }));
    await expect(fetchJson('https://example.test')).rejects.toBeInstanceOf(ResponseFormatError);
  });
});
