import type { SeatChangeEvent } from '@omega/shared';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DrizzleDb } from '../src/db/client';
import { seatHolds } from '../src/db/schema';
import { startHoldSweeper } from '../src/services/hold-sweeper';
import { createHold } from '../src/services/holds';
import { closeTestDb, getTestDb, minutesAgo, resetDb, vipSeats } from './helpers';

let db: DrizzleDb;

beforeAll(async () => {
  db = (await getTestDb()).db;
});
afterAll(closeTestDb);
beforeEach(async () => {
  await resetDb(db);
  // Only the interval is faked: postgres.js and vi.waitFor keep their real timers.
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function expiredHold() {
  const { event, vip, free } = await vipSeats(db);
  const seatIds = [free[0]!.id, free[1]!.id];
  await createHold(db, { eventId: event.id, zoneId: vip.id, seatIds }, minutesAgo(11));
  return { eventId: event.id, seatIds };
}

describe('startHoldSweeper', () => {
  it('deletes expired holds on each tick and notifies their seats as available', async () => {
    const expired = await expiredHold();
    const notified: SeatChangeEvent[] = [];
    const notify = vi.fn(async (change: SeatChangeEvent) => {
      notified.push(change);
    });
    const stop = startHoldSweeper(
      db,
      { notify, notifyReset: async () => {}, subscribe: async () => () => {} },
      30_000,
    );

    vi.advanceTimersByTime(29_999);
    expect(notify).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    await vi.waitFor(() => expect(notify).toHaveBeenCalledTimes(1));
    stop();

    expect(notified[0]!.eventId).toBe(expired.eventId);
    expect(notified[0]!.status).toBe('available');
    expect([...notified[0]!.seatIds].sort()).toEqual([...expired.seatIds].sort());
    expect(await db.select().from(seatHolds)).toEqual([]);
  });

  it('does nothing after stop()', async () => {
    await expiredHold();
    const notify = vi.fn(async () => {});
    startHoldSweeper(
      db,
      { notify, notifyReset: async () => {}, subscribe: async () => () => {} },
      30_000,
    )();

    vi.advanceTimersByTime(60_000);

    expect(await db.select().from(seatHolds)).toHaveLength(2);
    expect(notify).not.toHaveBeenCalled();
  });

  it('logs a failed sweep and keeps the interval alive', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const brokenDb = new Proxy({} as DrizzleDb, {
      get() {
        throw new Error('connect ECONNREFUSED');
      },
    });
    const stop = startHoldSweeper(
      brokenDb,
      { notify: async () => {}, notifyReset: async () => {}, subscribe: async () => () => {} },
      30_000,
    );

    vi.advanceTimersByTime(60_000);
    await vi.waitFor(() => expect(log).toHaveBeenCalledTimes(2));
    stop();

    expect(log).toHaveBeenCalledWith('[api] hold sweep failed', expect.any(Error));
  });
});
