/**
 * Security headers, defined once. deploy/nginx/weather.conf must send the same values
 * (securityHeaders.test.ts compares them), and `vite preview` sends them too, so the Playwright
 * smoke tests run against the real Content-Security-Policy.
 */

/** Every external origin the browser talks to. */
const CONNECT_ORIGINS = [
  'https://api.open-meteo.com',
  'https://geocoding-api.open-meteo.com',
  'https://ensemble-api.open-meteo.com',
  // Open-Meteo .om model files read by the map layer plugin.
  'https://openmeteo.s3.amazonaws.com',
  // OpenFreeMap base map: style, vector tiles, glyphs, sprites.
  'https://tiles.openfreemap.org',
];

const CSP_DIRECTIVES = [
  "default-src 'self'",
  // 'wasm-unsafe-eval' lets the map plugin compile its .om file decoder (WebAssembly); it does not
  // allow eval() of JavaScript.
  "script-src 'self' 'wasm-unsafe-eval'",
  // Inline style attributes set by MapLibre, Recharts and Radix positioning.
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  `connect-src 'self' ${CONNECT_ORIGINS.join(' ')}`,
  // MapLibre and the map plugin run web workers (same-origin files and blob: URLs).
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
];

/** Production CSP (served over HTTPS). */
export const CONTENT_SECURITY_POLICY = [...CSP_DIRECTIVES, 'upgrade-insecure-requests'].join('; ');

/** Local preview over http://localhost cannot upgrade requests to HTTPS. */
export const PREVIEW_CONTENT_SECURITY_POLICY = CSP_DIRECTIVES.join('; ');

export const PERMISSIONS_POLICY =
  'camera=(), microphone=(), geolocation=(self), payment=(), usb=(), browsing-topics=()';

/**
 * Cross-origin isolation lets the map plugin share decoded weather fields with its render
 * workers through SharedArrayBuffer instead of copying them for every tile. Every cross-origin
 * resource the app loads is fetched with CORS (Open-Meteo, S3, OpenFreeMap), as require-corp needs.
 */
export const CROSS_ORIGIN_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export function previewHeaders(): Record<string, string> {
  return {
    ...CROSS_ORIGIN_HEADERS,
    'Content-Security-Policy': PREVIEW_CONTENT_SECURITY_POLICY,
    'Permissions-Policy': PERMISSIONS_POLICY,
    'X-Content-Type-Options': 'nosniff',
  };
}
