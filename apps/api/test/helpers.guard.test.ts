import { describe, expect, it } from 'vitest';
import { assertTestDatabase } from './helpers';

describe('test database guard', () => {
  it('accepts a database whose name ends with _test', () => {
    expect(() => assertTestDatabase('postgres://b:b@localhost:5432/booking_test')).not.toThrow();
  });

  it('refuses any other database so resetDb() never truncates real data', () => {
    expect(() => assertTestDatabase('postgres://b:b@localhost:5432/booking')).toThrow(
      /non-test database/,
    );
  });
});
