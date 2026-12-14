import { readFileSync } from 'node:fs';
import { parseEnv as parseDotenv } from 'node:util';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadDbEnv, loadEnv, parseEnv } from '../src/env';

const TOKEN = 'x'.repeat(16);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('env validation', () => {
  it('parses a full env and defaults PORT to 4000', () => {
    const env = parseEnv({ DATABASE_URL: 'postgres://u:p@localhost:5432/db', ADMIN_TOKEN: TOKEN });
    expect(env).toEqual({
      DATABASE_URL: 'postgres://u:p@localhost:5432/db',
      ADMIN_TOKEN: TOKEN,
      PORT: 4000,
    });
  });

  it('throws naming DATABASE_URL when it is missing', () => {
    expect(() => parseEnv({ ADMIN_TOKEN: TOKEN })).toThrow(/DATABASE_URL/);
  });

  it('names every missing variable at once', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL.*ADMIN_TOKEN|ADMIN_TOKEN.*DATABASE_URL/s);
  });

  it('rejects a non-numeric PORT', () => {
    expect(() =>
      parseEnv({ DATABASE_URL: 'postgres://x', ADMIN_TOKEN: TOKEN, PORT: 'abc' }),
    ).toThrow(/PORT/);
  });
});

describe('ADMIN_TOKEN', () => {
  it('rejects a token shorter than 16 chars (it guards the demo reset)', () => {
    expect(() => parseEnv({ DATABASE_URL: 'postgres://x', ADMIN_TOKEN: 'short' })).toThrow(
      /ADMIN_TOKEN/,
    );
  });
});

describe('loadEnv', () => {
  it('exits the process with the missing variable name', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    loadEnv({ ADMIN_TOKEN: TOKEN });

    expect(exit).toHaveBeenCalledWith(1);
    expect(error.mock.calls.flat().join(' ')).toMatch(/DATABASE_URL/);
  });
});

describe('loadDbEnv', () => {
  it('needs only DATABASE_URL (migrate and seed scripts do not need ADMIN_TOKEN)', () => {
    expect(loadDbEnv({ DATABASE_URL: 'postgres://x' })).toEqual({ DATABASE_URL: 'postgres://x' });
  });
});

describe('.env.example', () => {
  it('holds every api variable with a valid value, so `cp .env.example .env` just works', () => {
    const file = readFileSync(new URL('../../../.env.example', import.meta.url), 'utf8');
    expect(() => parseEnv(parseDotenv(file))).not.toThrow();
  });
});
