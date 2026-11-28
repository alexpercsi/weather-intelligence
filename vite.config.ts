import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { configDefaults } from 'vitest/config';

import { CROSS_ORIGIN_HEADERS, previewHeaders } from './deploy/securityHeaders.ts';

// Nominatim's usage policy (https://operations.osmfoundation.org/policies/nominatim/) requires
// an identifying User-Agent and at most 1 request/s for the whole application. In production,
// nginx proxies /nominatim/ and enforces both (see deploy/nginx/weather.conf). This dev proxy
// mirrors the same path so the client code is identical in both environments.
const DEFAULT_NOMINATIM_USER_AGENT = 'WeatherIntelligence-dev/0.1 (local development)';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      // Keep SVG weather icons as separate, long-cached files instead of base64 in the JS bundle.
      assetsInlineLimit: (filePath: string) => (filePath.endsWith('.svg') ? false : undefined),
    },
    // Preview serves the production headers (incl. CSP) so e2e tests exercise them.
    preview: {
      headers: previewHeaders(),
      proxy: {
        '/nominatim': {
          target: 'https://nominatim.openstreetmap.org',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/nominatim/, ''),
          headers: { 'User-Agent': env.NOMINATIM_USER_AGENT || DEFAULT_NOMINATIM_USER_AGENT },
        },
      },
    },
    server: {
      headers: CROSS_ORIGIN_HEADERS,
      proxy: {
        '/nominatim': {
          target: 'https://nominatim.openstreetmap.org',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/nominatim/, ''),
          headers: {
            'User-Agent': env.NOMINATIM_USER_AGENT || DEFAULT_NOMINATIM_USER_AGENT,
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      exclude: [...configDefaults.exclude, 'e2e/**'],
      css: false,
    },
  };
});
