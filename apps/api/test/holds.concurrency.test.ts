import { Hold } from '@omega/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createDb } from '../src/db/client';
import { seatHolds } from '../src/db/schema';
import { assertTestDatabase, closeTestDb, getTestDb, resetDb, vipSeats } from './helpers';

/**
 * Proof that the database, not app code, stops double holds.
 * A separate pool with 20 connections makes the 200 requests really overlap inside Postgres.
 */
const url =
  process.env.DATABASE_URL_TEST ?? 'postgres://booking:booking@localhost:5432/booking_test';
assertTestDatabase(url);
const wide = createDb(url, { max: 20 });
const noopNotifier = {
  notify: async () => {},
  notifyReset: async () => {},
  subscribe: async () => () => {},
};
const app = createApp({
  db: wide.db,
  sql: wide.sql,
  adminToken: 'test-admin-token-0123',
  notifier: noopNotifier,
});

let target: { eventId: string; zoneId: string; seatIds: string[] };

beforeAll(async () => {
  const { db } = await getTestDb(); // migrates
  await resetDb(db);
  const { event, vip, free } = await vipSeats(db);
  target = { eventId: event.id, zoneId: vip.id, seatIds: free.map((s) => s.id) };
});
afterAll(async () => {
  await wide.sql.end();
  await closeTestDb();
});

function postHold(seatIds: string[]) {
  return app.request('/holds', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ eventId: target.eventId, zoneId: target.zoneId, seatIds }),
  });
}

describe('holds under concurrency', () => {
  it('allows exactly one hold per seat under 200 concurrent requests', async () => {
    const seatId = target.seatIds[0]!;
    const res = await Promise.all(Array.from({ length: 200 }, () => postHold([seatId])));

    expect(res.filter((r) => r.status === 201)).toHaveLength(1);
    expect(res.filter((r) => r.status === 409)).toHaveLength(199);
    expect(await wide.db.select().from(seatHolds)).toHaveLength(1);
  });

  it('never splits overlapping multi-seat requests: each seat ends up in one hold, no deadlock', async () => {
    const [a, b, c] = target.seatIds.slice(1, 4) as [string, string, string];
    // Same seats in different orders: without a fixed lock order these would deadlock.
    const shapes = [
      [a, b],
      [b, c],
      [c, a],
      [a, b, c],
      [c, b, a],
    ];
    const res = await Promise.all(
      Array.from({ length: 100 }, (_, i) => postHold(shapes[i % shapes.length]!)),
    );

    expect(res.every((r) => r.status === 201 || r.status === 409)).toBe(true);
    const winners = Hold.array().parse(
      await Promise.all(res.filter((r) => r.status === 201).map((r) => r.json())),
    );
    const heldSeats = winners.flatMap((h) => h.seats.map((s) => s.id));
    expect(new Set(heldSeats).size).toBe(heldSeats.length);
    expect(heldSeats.length).toBeGreaterThan(0);
  });
});
