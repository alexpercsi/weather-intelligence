import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CONTENT_SECURITY_POLICY,
  CROSS_ORIGIN_HEADERS,
  PERMISSIONS_POLICY,
} from './securityHeaders.ts';

const nginx = readFileSync(resolve(process.cwd(), 'deploy/nginx/weather.conf'), 'utf8');

function headerValues(name: string): string[] {
  const pattern = new RegExp(`add_header ${name} "([^"]*)" always;`, 'g');
  return [...nginx.matchAll(pattern)].map((match) => match[1] ?? '');
}

describe('nginx security headers match deploy/securityHeaders.ts', () => {
  it('sends the same Content-Security-Policy', () => {
    const values = headerValues('Content-Security-Policy');
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) expect(value).toBe(CONTENT_SECURITY_POLICY);
  });

  it('sends the same Permissions-Policy', () => {
    for (const value of headerValues('Permissions-Policy')) expect(value).toBe(PERMISSIONS_POLICY);
  });

  it('enables cross-origin isolation', () => {
    for (const [name, expected] of Object.entries(CROSS_ORIGIN_HEADERS)) {
      const values = headerValues(name);
      expect(values.length).toBeGreaterThan(0);
      for (const value of values) expect(value).toBe(expected);
    }
  });
});
