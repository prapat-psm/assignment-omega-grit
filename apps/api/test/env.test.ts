import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/env';

describe('env validation', () => {
  it('parses a full env and defaults PORT to 4000', () => {
    const env = parseEnv({ DATABASE_URL: 'postgres://u:p@localhost:5432/db', ADMIN_TOKEN: 't' });
    expect(env).toEqual({
      DATABASE_URL: 'postgres://u:p@localhost:5432/db',
      ADMIN_TOKEN: 't',
      PORT: 4000,
    });
  });

  it('throws naming DATABASE_URL when it is missing', () => {
    expect(() => parseEnv({ ADMIN_TOKEN: 't' })).toThrow(/DATABASE_URL/);
  });

  it('names every missing variable at once', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL.*ADMIN_TOKEN|ADMIN_TOKEN.*DATABASE_URL/s);
  });

  it('rejects a non-numeric PORT', () => {
    expect(() => parseEnv({ DATABASE_URL: 'postgres://x', ADMIN_TOKEN: 't', PORT: 'abc' })).toThrow(
      /PORT/,
    );
  });
});

describe('loadEnv', () => {
  it('exits the process with the missing variable name', async () => {
    const { vi } = await import('vitest');
    const { loadEnv } = await import('../src/env');
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    loadEnv({ ADMIN_TOKEN: 't' });

    expect(exit).toHaveBeenCalledWith(1);
    expect(error.mock.calls.flat().join(' ')).toMatch(/DATABASE_URL/);
    exit.mockRestore();
    error.mockRestore();
  });
});

describe('loadDbEnv', () => {
  it('needs only DATABASE_URL (migrate and seed scripts do not need ADMIN_TOKEN)', async () => {
    const { loadDbEnv } = await import('../src/env');
    expect(loadDbEnv({ DATABASE_URL: 'postgres://x' })).toEqual({ DATABASE_URL: 'postgres://x' });
  });
});
