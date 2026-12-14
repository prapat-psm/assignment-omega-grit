import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv as parseDotenv } from 'node:util';
import { describe, expect, it } from 'vitest';
import { parseWebEnv, webEnv } from '@/env';

describe('web env', () => {
  it('accepts an http(s) API_URL and drops the trailing slash', () => {
    expect(parseWebEnv({ API_URL: 'http://api:4000/' })).toEqual({ API_URL: 'http://api:4000' });
  });

  it.each([undefined, '', 'api:4000', 'ftp://api'])('names API_URL when it is %j', (value) => {
    expect(() => parseWebEnv({ API_URL: value })).toThrow('Invalid or missing env: API_URL');
  });

  it('webEnv reads the given env on each call', () => {
    expect(webEnv({ API_URL: 'https://x.example' }).API_URL).toBe('https://x.example');
  });
});

describe('.env.example', () => {
  it('holds a valid API_URL, so `cp .env.example .env` just works', () => {
    const file = readFileSync(path.join(import.meta.dirname, '../../../.env.example'), 'utf8');
    expect(() => parseWebEnv(parseDotenv(file))).not.toThrow();
  });
});
