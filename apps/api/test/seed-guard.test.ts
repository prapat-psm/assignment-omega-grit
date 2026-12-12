import { describe, expect, it } from 'vitest';
import { assertSeedAllowed } from '../src/db/seed';

describe('db:seed production guard', () => {
  it('allows seeding outside production', () => {
    expect(() => assertSeedAllowed({})).not.toThrow();
    expect(() => assertSeedAllowed({ NODE_ENV: 'development' })).not.toThrow();
  });

  it('refuses to truncate in production without ALLOW_SEED=true', () => {
    expect(() => assertSeedAllowed({ NODE_ENV: 'production' })).toThrow(/ALLOW_SEED=true/);
  });

  it('allows production when ALLOW_SEED=true (demo reset)', () => {
    expect(() => assertSeedAllowed({ NODE_ENV: 'production', ALLOW_SEED: 'true' })).not.toThrow();
  });
});
