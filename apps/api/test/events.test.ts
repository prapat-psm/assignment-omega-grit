import { EventDetail, EventSummary, Seat, SeatStatus } from '@omega/shared';
import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, type AppDeps } from '../src/app';
import type { DrizzleDb } from '../src/db/client';
import { events, seatHolds } from '../src/db/schema';
import { closeTestDb, firstEvent, getTestDb, resetDb } from './helpers';

const rootVersion: string = JSON.parse(
  readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'),
).version;

const noopNotifier = {
  notify: async () => {},
  notifyReset: async () => {},
  subscribe: async () => () => {},
};

/** A db whose every call throws, like Postgres being down. Message mimics a real driver error. */
const failingDb = new Proxy({} as DrizzleDb, {
  get() {
    throw new Error('connect ECONNREFUSED 10.0.0.5:5432 while running SELECT * FROM events');
  },
});

let deps: AppDeps;
let db: DrizzleDb;
const app = () => createApp(deps);

beforeAll(async () => {
  const t = await getTestDb();
  db = t.db;
  deps = { db: t.db, sql: t.sql, adminToken: 'test-admin-token-0123', notifier: noopNotifier };
});
afterAll(closeTestDb);
beforeEach(() => resetDb(db));
afterEach(() => vi.restoreAllMocks());

function withFailingDb() {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  return createApp({ ...deps, db: failingDb });
}

describe('GET /health', () => {
  it('health ok', async () => {
    const res = await app().request('/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', version: rootVersion });
  });

  it('health degraded', async () => {
    const res = await withFailingDb().request('/health');
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: 'degraded', version: rootVersion });
  });
});

describe('GET /events', () => {
  it('lists events', async () => {
    const res = await app().request('/events');
    expect(res.status).toBe(200);
    const list = EventSummary.array().parse(await res.json());
    expect(list).toHaveLength(3);
    const times = list.map((e) => Date.parse(e.startsAt));
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(list.every((e) => e.minPriceSatang === 250000)).toBe(true);
  });

  it('empty list', async () => {
    await db.delete(events);
    const res = await app().request('/events');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });

  it('db failure hides internals', async () => {
    const res = await withFailingDb().request('/events');
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({
      error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' },
    });
    expect(text).not.toMatch(/stack|ECONNREFUSED|SELECT|10\.0\.0\.5/);
    expect(console.error).toHaveBeenCalled();
  });
});

describe('GET /events/:slug', () => {
  it('event detail', async () => {
    const { event, seats } = await firstEvent(db);
    const res = await app().request(`/events/${event.slug}`);
    expect(res.status).toBe(200);
    const detail = EventDetail.parse(await res.json());
    expect(detail.slug).toBe(event.slug);
    expect(detail.zones.map((z) => z.sortOrder)).toEqual(
      [...detail.zones.map((z) => z.sortOrder)].sort((a, b) => a - b),
    );
    const vip = detail.zones[0]!;
    expect(vip.name).toBe('VIP');
    expect(vip.totalSeats).toBe(40);
    const vipRes = await app().request(`/events/${event.slug}/zones/${vip.id}/seats`);
    const vipSeats = Seat.array().parse(await vipRes.json());
    expect(vip.availableSeats).toBe(vipSeats.filter((s) => s.status === 'available').length);
    expect(vip.availableSeats).toBeLessThan(40);
    expect(seats.length).toBe(224);
  });

  it('unknown slug', async () => {
    const res = await app().request('/events/no-such-event');
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('db failure on detail is 500 INTERNAL', async () => {
    const res = await withFailingDb().request('/events/anything');
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: { code: 'INTERNAL' } });
  });
});

describe('GET /events/:slug/zones/:zoneId/seats', () => {
  it('zone seats', async () => {
    const { event, zones } = await firstEvent(db);
    const res = await app().request(`/events/${event.slug}/zones/${zones[0]!.id}/seats`);
    expect(res.status).toBe(200);
    const list = Seat.array().parse(await res.json());
    expect(list).toHaveLength(40);
    expect(list.every((s) => SeatStatus.options.includes(s.status))).toBe(true);
    expect(list.slice(0, 2).map((s) => `${s.rowLabel}${s.number}`)).toEqual(['A1', 'A2']);
    expect(list.at(-1)).toMatchObject({ rowLabel: 'D', number: 10 });
  });

  it('invalid zone id', async () => {
    const { event } = await firstEvent(db);
    const res = await app().request(`/events/${event.slug}/zones/not-a-uuid/seats`);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: 'VALIDATION' } });
  });

  it('zone from another event', async () => {
    const { event, zones } = await firstEvent(db);
    const other = (await db.select().from(events)).find((e) => e.id !== event.id)!;
    const res = await app().request(`/events/${other.slug}/zones/${zones[0]!.id}/seats`);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('unknown event slug with a valid zone id', async () => {
    const { zones } = await firstEvent(db);
    const res = await app().request(`/events/no-such-event/zones/${zones[0]!.id}/seats`);
    expect(res.status).toBe(404);
  });

  it('expired hold shows available', async () => {
    const { event, zones } = await firstEvent(db);
    const url = `/events/${event.slug}/zones/${zones[0]!.id}/seats`;
    const free = ((await (await app().request(url)).json()) as Seat[]).find(
      (s) => s.status === 'available',
    )!;
    await db.insert(seatHolds).values({
      seatId: free.id,
      eventId: event.id,
      holdId: crypto.randomUUID(),
      expiresAt: new Date(Date.now() - 1000),
    });
    const after = (await (await app().request(url)).json()) as Seat[];
    expect(after.find((s) => s.id === free.id)!.status).toBe('available');
  });
});

describe('unknown route', () => {
  it('unknown route', async () => {
    const res = await app().request('/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route GET /nope not found' },
    });
  });
});
