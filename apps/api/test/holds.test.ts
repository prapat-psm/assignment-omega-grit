import { ApiErrorBody, Hold, HOLD_TTL_MS, Seat, type SeatChangeEvent } from '@omega/shared';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, type AppDeps, type Notifier } from '../src/app';
import type { DrizzleDb } from '../src/db/client';
import { seatHolds } from '../src/db/schema';
import { createHold } from '../src/services/holds';
import { closeTestDb, getTestDb, minutesAgo, resetDb, vipSeats } from './helpers';

let db: DrizzleDb;
let deps: AppDeps;
let notified: SeatChangeEvent[];

const recordingNotifier: Notifier = {
  notify: async (change) => {
    notified.push(change);
  },
  notifyReset: async () => {},
  subscribe: async () => () => {},
};
const app = () => createApp(deps);

beforeAll(async () => {
  const t = await getTestDb();
  db = t.db;
  deps = { db, sql: t.sql, adminToken: 'test-admin-token-0123', notifier: recordingNotifier };
});
afterAll(closeTestDb);
afterEach(() => vi.restoreAllMocks());
beforeEach(async () => {
  notified = [];
  await resetDb(db);
});

function postHold(body: unknown) {
  return app().request('/holds', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function zoneStatus(eventSlug: string, zoneId: string) {
  const res = await app().request(`/events/${eventSlug}/zones/${zoneId}/seats`);
  const list = Seat.array().parse(await res.json());
  return new Map(list.map((s) => [s.id, s.status]));
}

async function errorOf(res: Response) {
  return ApiErrorBody.parse(await res.json()).error;
}

describe('POST /holds', () => {
  it('holds 2 free VIP seats for 10 minutes', async () => {
    const { event, vip, free } = await vipSeats(db);
    const seatIds = [free[0]!.id, free[1]!.id];

    const res = await postHold({ eventId: event.id, zoneId: vip.id, seatIds });

    expect(res.status).toBe(201);
    const hold = Hold.parse(await res.json());
    expect(Date.parse(hold.expiresAt) - Date.parse(hold.serverNow)).toBe(HOLD_TTL_MS);
    expect(Math.abs(Date.parse(hold.serverNow) - Date.now())).toBeLessThan(5_000);
    expect(hold.totalSatang).toBe(1_300_000);
    expect(hold.zone).toEqual({ name: 'VIP', priceSatang: 650_000 });
    // Checkout needs the slug to link back to the seat map, and the title for the summary.
    expect(hold.event).toEqual({ slug: event.slug, title: event.title });
    expect(hold.seats.map((s) => s.id).sort()).toEqual([...seatIds].sort());

    const status = await zoneStatus(event.slug, vip.id);
    expect(seatIds.map((id) => status.get(id))).toEqual(['held', 'held']);
    expect(notified).toEqual([
      { eventId: event.id, seatIds: hold.seats.map((s) => s.id), status: 'held' },
    ]);
  });

  it('rejects an already held seat with 409 and holds none of the request', async () => {
    const { event, vip, free } = await vipSeats(db);
    const [taken, other] = [free[0]!.id, free[1]!.id];
    expect((await postHold({ eventId: event.id, zoneId: vip.id, seatIds: [taken] })).status).toBe(
      201,
    );

    const res = await postHold({ eventId: event.id, zoneId: vip.id, seatIds: [other, taken] });

    expect(res.status).toBe(409);
    const error = await errorOf(res);
    expect(error.code).toBe('SEATS_UNAVAILABLE');
    expect(error.details).toEqual({ unavailableSeatIds: [taken] });
    expect((await zoneStatus(event.slug, vip.id)).get(other)).toBe('available');
    expect(notified).toHaveLength(1);
  });

  it('rejects a booked seat with 409', async () => {
    const { event, vip, free, booked } = await vipSeats(db);
    const res = await postHold({
      eventId: event.id,
      zoneId: vip.id,
      seatIds: [free[0]!.id, booked[0]!.id],
    });

    expect(res.status).toBe(409);
    expect((await errorOf(res)).details).toEqual({ unavailableSeatIds: [booked[0]!.id] });
    expect(await db.select().from(seatHolds)).toEqual([]);
  });

  it('rejects a seat from another zone with 400 and holds nothing', async () => {
    const { event, vip, free, goldSeat } = await vipSeats(db);
    const res = await postHold({
      eventId: event.id,
      zoneId: vip.id,
      seatIds: [free[0]!.id, goldSeat.id],
    });

    expect(res.status).toBe(400);
    expect((await errorOf(res)).code).toBe('VALIDATION');
    expect(await db.select().from(seatHolds)).toEqual([]);
  });

  it('rejects a zone of another event with 400', async () => {
    const { vip, free } = await vipSeats(db);
    const res = await postHold({
      eventId: crypto.randomUUID(),
      zoneId: vip.id,
      seatIds: [free[0]!.id],
    });
    expect(res.status).toBe(400);
  });

  it('rejects an unknown seat id with 400', async () => {
    const { event, vip } = await vipSeats(db);
    const res = await postHold({
      eventId: event.id,
      zoneId: vip.id,
      seatIds: [crypto.randomUUID()],
    });
    expect(res.status).toBe(400);
  });

  it.each([
    ['duplicate seat ids', (ids: string[]) => [ids[0], ids[0]]],
    ['7 seats', (ids: string[]) => ids.slice(0, 7)],
    ['no seats', () => []],
  ])('rejects %s with 400', async (_name, pick) => {
    const { event, vip, free } = await vipSeats(db);
    const res = await postHold({
      eventId: event.id,
      zoneId: vip.id,
      seatIds: pick(free.map((s) => s.id)),
    });
    expect(res.status).toBe(400);
    expect((await errorOf(res)).code).toBe('VALIDATION');
  });

  it('rejects a body that is not JSON with 400', async () => {
    const res = await postHold('{not json');
    expect(res.status).toBe(400);
    expect((await errorOf(res)).code).toBe('VALIDATION');
  });

  it('lets a new request take a seat whose hold has expired', async () => {
    const { event, vip, free } = await vipSeats(db);
    const seatId = free[0]!.id;
    await createHold(db, { eventId: event.id, zoneId: vip.id, seatIds: [seatId] }, minutesAgo(11));

    const res = await postHold({ eventId: event.id, zoneId: vip.id, seatIds: [seatId] });

    expect(res.status).toBe(201);
    expect(await db.select().from(seatHolds)).toHaveLength(1);
  });

  it('still answers 201 when the realtime notify fails, since the hold is committed', async () => {
    const { event, vip, free } = await vipSeats(db);
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const broken = createApp({
      ...deps,
      notifier: {
        notify: () => Promise.reject(new Error('LISTEN connection lost')),
        notifyReset: async () => {},
        subscribe: async () => () => {},
      },
    });

    const res = await broken.request('/holds', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ eventId: event.id, zoneId: vip.id, seatIds: [free[0]!.id] }),
    });

    expect(res.status).toBe(201);
    expect(log).toHaveBeenCalled();
  });
});

describe('GET /holds/:holdId', () => {
  it('returns the hold', async () => {
    const { event, vip, free } = await vipSeats(db);
    const created = await createHold(db, {
      eventId: event.id,
      zoneId: vip.id,
      seatIds: [free[0]!.id],
    });

    const res = await app().request(`/holds/${created.holdId}`);

    expect(res.status).toBe(200);
    const hold = Hold.parse(await res.json());
    expect({ ...hold, serverNow: '' }).toEqual({ ...created, serverNow: '' });
  });

  it('returns 410 HOLD_EXPIRED when the hold has expired', async () => {
    const { event, vip, free } = await vipSeats(db);
    const old = await createHold(
      db,
      { eventId: event.id, zoneId: vip.id, seatIds: [free[0]!.id] },
      minutesAgo(11),
    );
    const res = await app().request(`/holds/${old.holdId}`);
    expect(res.status).toBe(410);
    expect((await errorOf(res)).code).toBe('HOLD_EXPIRED');
  });

  it('returns 404 for an unknown hold and 400 for a bad id', async () => {
    expect((await app().request(`/holds/${crypto.randomUUID()}`)).status).toBe(404);
    expect((await app().request('/holds/nope')).status).toBe(400);
  });
});

describe('DELETE /holds/:holdId', () => {
  it('frees the seats, notifies, and is idempotent', async () => {
    const { event, vip, free } = await vipSeats(db);
    const seatIds = [free[0]!.id, free[1]!.id];
    const hold = await createHold(db, { eventId: event.id, zoneId: vip.id, seatIds });

    const first = await app().request(`/holds/${hold.holdId}`, { method: 'DELETE' });
    const second = await app().request(`/holds/${hold.holdId}`, { method: 'DELETE' });

    expect([first.status, second.status]).toEqual([204, 204]);
    const status = await zoneStatus(event.slug, vip.id);
    expect(seatIds.map((id) => status.get(id))).toEqual(['available', 'available']);
    expect(notified).toHaveLength(1);
    expect(notified[0]!.status).toBe('available');
    expect([...notified[0]!.seatIds].sort()).toEqual([...seatIds].sort());
  });

  it('returns 400 for a bad id', async () => {
    expect((await app().request('/holds/nope', { method: 'DELETE' })).status).toBe(400);
  });
});
