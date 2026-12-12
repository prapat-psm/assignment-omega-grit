import { EventDetail, EventSummary, Seat } from '@omega/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DrizzleDb } from '../src/db/client';
import { bookingSeats, events, seatHolds } from '../src/db/schema';
import { findZoneInEvent, getEventDetail, listEvents } from '../src/services/events';
import { getSeatsForZone } from '../src/services/seats';
import { closeTestDb, firstEvent, getTestDb, resetDb } from './helpers';

let db: DrizzleDb;

beforeAll(async () => {
  db = (await getTestDb()).db;
});
afterAll(closeTestDb);
beforeEach(() => resetDb(db));

const minutes = (n: number) => new Date(Date.now() + n * 60_000);

async function holdSeat(seatId: string, eventId: string, expiresAt: Date) {
  await db.insert(seatHolds).values({ seatId, eventId, holdId: crypto.randomUUID(), expiresAt });
}

async function bookedSeatIds() {
  const rows = await db.select({ id: bookingSeats.seatId }).from(bookingSeats);
  return new Set(rows.map((r) => r.id));
}

describe('listEvents', () => {
  it('returns every event by start time with the cheapest zone price', async () => {
    const list = await listEvents(db);
    expect(EventSummary.array().parse(list)).toHaveLength(3);
    const times = list.map((e) => Date.parse(e.startsAt));
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(list.every((e) => e.minPriceSatang === 250000)).toBe(true);
  });

  it('returns [] when there are no events', async () => {
    await db.delete(events);
    expect(await listEvents(db)).toEqual([]);
  });
});

describe('getEventDetail', () => {
  it('returns zones by sortOrder with total and available seats', async () => {
    const { event, zones, seats } = await firstEvent(db);
    const booked = await bookedSeatIds();
    const detail = EventDetail.parse(await getEventDetail(db, event.slug));

    expect(detail.zones.map((z) => z.name)).toEqual(['VIP', 'GOLD', 'SILVER']);
    for (const zone of detail.zones) {
      const zoneSeats = seats.filter((s) => s.zoneId === zone.id);
      expect(zone.totalSeats).toBe(zoneSeats.length);
      expect(zone.availableSeats).toBe(zoneSeats.filter((s) => !booked.has(s.id)).length);
    }
    expect(zones).toHaveLength(3);
  });

  it('counts an active hold as unavailable and an expired hold as available', async () => {
    const { event, zones, seats } = await firstEvent(db);
    const vip = zones[0]!;
    const booked = await bookedSeatIds();
    const free = seats.filter((s) => s.zoneId === vip.id && !booked.has(s.id));
    const before = (await getEventDetail(db, event.slug))!.zones[0]!.availableSeats;

    await holdSeat(free[0]!.id, event.id, minutes(5));
    await holdSeat(free[1]!.id, event.id, minutes(-1));

    expect((await getEventDetail(db, event.slug))!.zones[0]!.availableSeats).toBe(before - 1);
  });

  it('returns null for an unknown slug', async () => {
    expect(await getEventDetail(db, 'no-such-event')).toBeNull();
  });
});

describe('findZoneInEvent', () => {
  it('finds a zone only under its own event', async () => {
    const { event, zones } = await firstEvent(db);
    expect(await findZoneInEvent(db, event.slug, zones[0]!.id)).toBe(true);

    const all = await listEvents(db);
    const otherSlug = all.find((e) => e.slug !== event.slug)!.slug;
    expect(await findZoneInEvent(db, otherSlug, zones[0]!.id)).toBe(false);
    expect(await findZoneInEvent(db, 'no-such-event', zones[0]!.id)).toBe(false);
  });
});

describe('getSeatsForZone', () => {
  it('returns every seat of the zone ordered by row then number', async () => {
    const { zones, seats } = await firstEvent(db);
    const vip = zones[0]!;
    const result = Seat.array().parse(await getSeatsForZone(db, vip.id));

    expect(result).toHaveLength(40);
    const expected = seats
      .filter((s) => s.zoneId === vip.id)
      .map((s) => `${s.rowLabel}${s.number}`);
    expect(result.map((s) => `${s.rowLabel}${s.number}`)).toEqual(expected);
    expect(result.slice(0, 3).map((s) => s.number)).toEqual([1, 2, 3]);
  });

  it('computes booked, held and available (expired hold = available)', async () => {
    const { event, zones, seats } = await firstEvent(db);
    const vip = zones[0]!;
    const booked = await bookedSeatIds();
    const vipSeats = seats.filter((s) => s.zoneId === vip.id);
    const [active, expired] = vipSeats.filter((s) => !booked.has(s.id));
    const bookedSeat = vipSeats.find((s) => booked.has(s.id))!;

    await holdSeat(active!.id, event.id, minutes(5));
    await holdSeat(expired!.id, event.id, minutes(-1));

    const status = new Map((await getSeatsForZone(db, vip.id)).map((s) => [s.id, s.status]));
    expect(status.get(active!.id)).toBe('held');
    expect(status.get(expired!.id)).toBe('available');
    expect(status.get(bookedSeat.id)).toBe('booked');
  });
});
