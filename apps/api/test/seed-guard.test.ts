import { describe, expect, it } from 'vitest';
import { assertSeedAllowed } from '../src/db/seed';

const LOCAL = 'postgres://booking:booking@localhost:5432/booking';
const DOCKER = 'postgres://booking:booking@postgres:5432/booking';
const REMOTE = 'postgres://u:p@db.railway.internal:5432/railway';

describe('db:seed guard (fail-closed)', () => {
  it('allows a local database', () => {
    expect(() => assertSeedAllowed({ DATABASE_URL: LOCAL })).not.toThrow();
    expect(() => assertSeedAllowed({ DATABASE_URL: DOCKER })).not.toThrow();
    expect(() =>
      assertSeedAllowed({ DATABASE_URL: 'postgres://b:b@127.0.0.1:5432/b' }),
    ).not.toThrow();
  });

  it('refuses a remote database even when NODE_ENV is not set', () => {
    expect(() => assertSeedAllowed({ DATABASE_URL: REMOTE })).toThrow(/ALLOW_SEED=true/);
  });

  it('refuses production even on a local host', () => {
    expect(() => assertSeedAllowed({ DATABASE_URL: LOCAL, NODE_ENV: 'production' })).toThrow(
      /ALLOW_SEED=true/,
    );
  });

  it('refuses an unparsable DATABASE_URL', () => {
    expect(() => assertSeedAllowed({ DATABASE_URL: 'not a url' })).toThrow(/ALLOW_SEED=true/);
  });

  it('allows anything with ALLOW_SEED=true (first deploy, demo reset)', () => {
    expect(() =>
      assertSeedAllowed({ DATABASE_URL: REMOTE, NODE_ENV: 'production', ALLOW_SEED: 'true' }),
    ).not.toThrow();
  });
});

describe('db:seed CLI', () => {
  it('reports the missing DATABASE_URL before the truncate guard', async () => {
    const { spawnSync } = await import('node:child_process');
    const { fileURLToPath } = await import('node:url');
    const script = fileURLToPath(new URL('../src/cli/seed.ts', import.meta.url));
    const env = { PATH: process.env.PATH ?? '' };
    const run = spawnSync(process.execPath, ['--import', 'tsx', script], { env, encoding: 'utf8' });

    expect(run.status).toBe(1);
    expect(run.stderr).toContain('Invalid or missing env: DATABASE_URL');
  }, 20_000);
});
