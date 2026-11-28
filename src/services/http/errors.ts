/** Errors raised by the service layer. UI code maps these to user-facing messages. */

export class NetworkError extends Error {
  readonly kind = 'network';
  constructor(message = 'The network request failed', options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'NetworkError';
  }
}

export class TimeoutError extends Error {
  readonly kind = 'timeout';
  readonly timeoutMs: number;
  constructor(timeoutMs: number) {
    super(`The request timed out after ${timeoutMs} ms`);
    this.name = 'TimeoutError';
    this.timeoutMs = timeoutMs;
  }
}

export class HttpError extends Error {
  readonly kind = 'http';
  readonly status: number;
  /** Seconds to wait before retrying, from a Retry-After header, when given. */
  readonly retryAfterSeconds?: number;
  constructor(status: number, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }
}

/** The response arrived but did not have the expected shape. */
export class ResponseFormatError extends Error {
  readonly kind = 'format';
  constructor(message: string) {
    super(message);
    this.name = 'ResponseFormatError';
  }
}

export type ServiceError = NetworkError | TimeoutError | HttpError | ResponseFormatError;

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * Whether retrying could help: network failures, timeouts and server errors. Client errors
 * (bad request, not found) and rate limiting are not retried automatically.
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof NetworkError || error instanceof TimeoutError) return true;
  if (error instanceof HttpError) return error.status >= 500;
  return false;
}

export interface ErrorDescription {
  title: string;
  detail: string;
}

/** User-facing wording for a service error. */
export function describeError(error: unknown, subject: string): ErrorDescription {
  if (error instanceof HttpError && error.isRateLimited) {
    return {
      title: `${subject} is busy`,
      detail: 'Too many requests right now. Please try again in a minute.',
    };
  }
  if (error instanceof TimeoutError) {
    return { title: `${subject} is not responding`, detail: 'The request took too long.' };
  }
  if (error instanceof NetworkError) {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return {
      title: isOffline ? 'You are offline' : `Could not reach ${subject}`,
      detail: isOffline
        ? 'Reconnect to load fresh data.'
        : 'Check your connection, or try again shortly.',
    };
  }
  if (error instanceof HttpError) {
    return {
      title: `${subject} returned an error`,
      detail: error.status >= 500 ? 'The service is having problems.' : error.message,
    };
  }
  if (error instanceof ResponseFormatError) {
    return { title: `Unexpected response from ${subject}`, detail: error.message };
  }
  return { title: 'Something went wrong', detail: 'Please try again.' };
}
