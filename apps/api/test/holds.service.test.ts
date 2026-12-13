import { HOLD_TTL_MS } from '@omega/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DrizzleDb } from '../src/db/client';
import { seatHolds } from '../src/db/schema';
import { ApiError } from '../src/lib/errors';
import { createHold, getHold, releaseHold, sweepExpiredHolds } from '../src/services/holds';
import { closeTestDb, getTestDb, minutesAgo, resetDb, vipSeats } from './helpers';

let db: DrizzleDb;

beforeAll(async () => {
  db = (await getTestDb()).db;
});
afterAll(closeTestDb);
beforeEach(() => resetDb(db));

async function rejection(p: Promise<unknown>): Promise<ApiError> {
  const err = await p.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(ApiError);
  return err as ApiError;
}

describe('createHold', () => {
  it('holds the seats until now + HOLD_TTL_MS and prices them', async () => {
    const { event, vip, free } = await vipSeats(db);
    const now = new Date('2026-12-15T12:00:00.000Z');
    const seatIds = [free[0]!.id, free[1]!.id];

    const hold = await createHold(db, { eventId: event.id, zoneId: vip.id, seatIds }, now);

    expect(hold.expiresAt).toBe(new Date(now.getTime() + HOLD_TTL_MS).toISOString());
    expect(hold.serverNow).toBe(now.toISOString());
    expect(hold.totalSatang).toBe(2 * 650_000);
    const rows = await db.select().from(seatHolds).where(eq(seatHolds.holdId, hold.holdId));
    expect(rows.map((r) => r.seatId).sort()).toEqual([...seatIds].sort());
    expect(rows[0]!.expiresAt.toISOString()).toBe(hold.expiresAt);
  });

  it('is all or nothing: one taken seat ➝ 409 and the other seat is not held', async () => {
    const { event, vip, free } = await vipSeats(db);
    const [taken, other] = [free[0]!.id, free[1]!.id];
    await createHold(db, { eventId: event.id, zoneId: vip.id, seatIds: [taken] });

    const err = await rejection(
      createHold(db, { eventId: event.id, zoneId: vip.id, seatIds: [other, taken] }),
    );

    expect(err).toMatchObject({ status: 409, code: 'SEATS_UNAVAILABLE' });
    expect(err.details).toEqual({ unavailableSeatIds: [taken] });
    expect(await db.select().from(seatHolds).where(eq(seatHolds.seatId, other))).toEqual([]);
  });

  it('rejects a booked seat with 409', async () => {
    const { event, vip, booked } = await vipSeats(db);
    const err = await rejection(
      createHold(db, { eventId: event.id, zoneId: vip.id, seatIds: [booked[0]!.id] }),
    );
    expect(err).toMatchObject({ status: 409, details: { unavailableSeatIds: [booked[0]!.id] } });
  });

  it('rejects seats outside the zone or event with 400', async () => {
    const { event, vip, free, goldSeat } = await vipSeats(db);
    const unknown = crypto.randomUUID();
    const err = await rejection(
      createHold(db, {
        eventId: event.id,
        zoneId: vip.id,
        seatIds: [free[0]!.id, goldSeat.id, unknown],
      }),
    );
    expect(err).toMatchObject({ status: 400, code: 'VALIDATION' });
    expect(err.details).toEqual({ invalidSeatIds: [goldSeat.id, unknown] });
    expect(await db.select().from(seatHolds)).toEqual([]);
  });

  it('replaces an expired hold on the same seat', async () => {
    const { event, vip, free } = await vipSeats(db);
    const input = { eventId: event.id, zoneId: vip.id, seatIds: [free[0]!.id] };
    const old = await createHold(db, input, minutesAgo(11));

    const fresh = await createHold(db, input);

    const rows = await db.select().from(seatHolds);
    expect(rows.map((r) => r.holdId)).toEqual([fresh.holdId]);
    expect(fresh.holdId).not.toBe(old.holdId);
  });
});

describe('getHold', () => {
  it('returns an active hold', async () => {
    const { event, vip, free } = await vipSeats(db);
    const created = await createHold(db, {
      eventId: event.id,
      zoneId: vip.id,
      seatIds: [free[1]!.id, free[0]!.id],
    });
    const hold = await getHold(db, created.holdId);
    expect({ ...hold, serverNow: '' }).toEqual({ ...created, serverNow: '' });
  });

  it('throws 410 once expired and 404 when unknown', async () => {
    const { event, vip, free } = await vipSeats(db);
    const input = { eventId: event.id, zoneId: vip.id, seatIds: [free[0]!.id] };
    const old = await createHold(db, input, minutesAgo(11));

    expect(await rejection(getHold(db, old.holdId))).toMatchObject({
      status: 410,
      code: 'HOLD_EXPIRED',
    });
    expect(await rejection(getHold(db, crypto.randomUUID()))).toMatchObject({ status: 404 });
  });
});

describe('getHold after the sweeper', () => {
  it('turns 410 into 404 once the expired rows are swept: clients treat both as "hold is gone"', async () => {
    const { event, vip, free } = await vipSeats(db);
    const old = await createHold(
      db,
      { eventId: event.id, zoneId: vip.id, seatIds: [free[0]!.id] },
      minutesAgo(11),
    );
    expect(await rejection(getHold(db, old.holdId))).toMatchObject({ status: 410 });

    await sweepExpiredHolds(db);

    expect(await rejection(getHold(db, old.holdId))).toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
  });
});

describe('releaseHold', () => {
  it('deletes the hold, returns its seats, and returns null the second time', async () => {
    const { event, vip, free } = await vipSeats(db);
    const seatIds = [free[0]!.id, free[1]!.id];
    const hold = await createHold(db, { eventId: event.id, zoneId: vip.id, seatIds });

    const released = await releaseHold(db, hold.holdId);

    expect(released?.eventId).toBe(event.id);
    expect([...released!.seatIds].sort()).toEqual([...seatIds].sort());
    expect(await db.select().from(seatHolds)).toEqual([]);
    expect(await releaseHold(db, hold.holdId)).toBeNull();
  });
});

describe('sweepExpiredHolds', () => {
  it('removes only expired holds and groups their seats by event', async () => {
    const { event, vip, free } = await vipSeats(db);
    const expired = [free[0]!.id, free[1]!.id];
    await createHold(db, { eventId: event.id, zoneId: vip.id, seatIds: expired }, minutesAgo(11));
    const active = await createHold(db, {
      eventId: event.id,
      zoneId: vip.id,
      seatIds: [free[2]!.id],
    });

    const swept = await sweepExpiredHolds(db);

    expect(swept).toHaveLength(1);
    expect(swept[0]!.eventId).toBe(event.id);
    expect([...swept[0]!.seatIds].sort()).toEqual([...expired].sort());
    const left = await db.select().from(seatHolds);
    expect(left.map((h) => h.holdId)).toEqual([active.holdId]);
    expect(await sweepExpiredHolds(db)).toEqual([]);
  });
});
