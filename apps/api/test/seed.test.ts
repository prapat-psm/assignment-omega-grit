import { randomUUID } from 'node:crypto';
import { count, eq, sql as rawSql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DrizzleDb } from '../src/db/client';
import { bookings, bookingSeats, events, seatHolds, seats, zones } from '../src/db/schema';
import { closeTestDb, firstEvent, getTestDb, resetDb } from './helpers';

/** postgres.js puts the SQLSTATE on the error; Drizzle wraps it in `cause`. */
async function pgErrorCode(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    return e.cause?.code ?? e.code;
  }
  throw new Error('expected the query to fail');
}

type AnyTable =
  | typeof events
  | typeof zones
  | typeof seats
  | typeof bookings
  | typeof bookingSeats
  | typeof seatHolds;

async function tableCounts(db: DrizzleDb) {
  const c = async (t: AnyTable) => (await db.select({ n: count() }).from(t))[0]?.n;
  return {
    events: await c(events),
    zones: await c(zones),
    seats: await c(seats),
    bookings: await c(bookings),
    bookingSeats: await c(bookingSeats),
    seatHolds: await c(seatHolds),
  };
}

function bookingRow(eventId: string, overrides: Partial<typeof bookings.$inferInsert> = {}) {
  return {
    code: `TEST-${randomUUID().slice(0, 6)}`,
    eventId,
    holdId: randomUUID(),
    customerName: 'Test User',
    email: 'test@example.com',
    phone: '0812345678',
    totalSatang: 650000,
    paymentMethod: 'card' as const,
    ...overrides,
  };
}

let db: DrizzleDb;

beforeAll(async () => {
  db = (await getTestDb()).db;
});
afterAll(closeTestDb);
beforeEach(() => resetDb(db));

describe('seed', () => {
  it('seed creates demo data', async () => {
    const allEvents = await db.select().from(events);
    expect(allEvents).toHaveLength(3);

    const { event, zones: z, seats: s } = await firstEvent(db);
    expect(z.map((x) => x.name)).toEqual(['VIP', 'GOLD', 'SILVER']);
    expect(z.map((x) => x.priceSatang)).toEqual([650000, 450000, 250000]);

    const perZone = z.map((zone) => s.filter((seat) => seat.zoneId === zone.id).length);
    expect(perZone).toEqual([40, 72, 112]);
    expect(event.slug).toBeTruthy();
  });

  it('pre-books about 10% of seats with SEED- codes', async () => {
    const counts = await tableCounts(db);
    expect(counts.seats).toBe(224 * 3);
    const ratio = Number(counts.bookingSeats) / Number(counts.seats);
    expect(ratio).toBeGreaterThan(0.05);
    expect(ratio).toBeLessThan(0.15);

    const codes = await db.select({ code: bookings.code }).from(bookings);
    expect(codes.every((b) => b.code.startsWith('SEED-'))).toBe(true);
    expect(counts.seatHolds).toBe(0);
  });

  it('booked seed seats stay inside one zone per booking', async () => {
    const rows = await db
      .select({ bookingId: bookingSeats.bookingId, zoneId: seats.zoneId })
      .from(bookingSeats)
      .innerJoin(seats, eq(seats.id, bookingSeats.seatId));
    const zonesPerBooking = new Map<string, Set<string>>();
    for (const r of rows) {
      const set = zonesPerBooking.get(r.bookingId) ?? new Set();
      set.add(r.zoneId);
      zonesPerBooking.set(r.bookingId, set);
    }
    expect([...zonesPerBooking.values()].every((set) => set.size === 1)).toBe(true);
  });

  it('seed is idempotent', async () => {
    const first = await tableCounts(db);
    await resetDb(db);
    const second = await tableCounts(db);
    expect(second).toEqual(first);
  });
});

describe('constraints', () => {
  it('booking_seats seat unique', async () => {
    const [booked] = await db.select().from(bookingSeats).limit(1);
    if (!booked) throw new Error('seed has no bookings');
    const { event } = await firstEvent(db);
    const [other] = await db.insert(bookings).values(bookingRow(event.id)).returning();

    const code = await pgErrorCode(
      db.insert(bookingSeats).values({
        bookingId: other!.id,
        seatId: booked.seatId,
        eventId: booked.eventId,
      }),
    );
    expect(code).toBe('23505');
  });

  it('seat_holds seat pk', async () => {
    const { event, seats: s } = await firstEvent(db);
    const seat = s[0]!;
    const hold = {
      seatId: seat.id,
      eventId: event.id,
      expiresAt: new Date(Date.now() + 600_000),
    };
    await db.insert(seatHolds).values({ ...hold, holdId: randomUUID() });

    const code = await pgErrorCode(db.insert(seatHolds).values({ ...hold, holdId: randomUUID() }));
    expect(code).toBe('23505');
  });

  it('booking hold_id unique', async () => {
    const { event } = await firstEvent(db);
    const holdId = randomUUID();
    await db.insert(bookings).values(bookingRow(event.id, { holdId }));

    const code = await pgErrorCode(db.insert(bookings).values(bookingRow(event.id, { holdId })));
    expect(code).toBe('23505');
  });

  it('booking code unique', async () => {
    const { event } = await firstEvent(db);
    await db.insert(bookings).values(bookingRow(event.id, { code: 'OMG-AAAAAA' }));

    const code = await pgErrorCode(
      db.insert(bookings).values(bookingRow(event.id, { code: 'OMG-AAAAAA' })),
    );
    expect(code).toBe('23505');
  });

  it('payment_method check', async () => {
    const { event } = await firstEvent(db);
    const code = await pgErrorCode(
      db.execute(rawSql`
        insert into bookings (code, event_id, hold_id, customer_name, email, phone, total_satang, payment_method)
        values ('OMG-CASH01', ${event.id}, ${randomUUID()}, 'A', 'a@x.io', '0812345678', 100, 'cash')
      `),
    );
    expect(code).toBe('23514');
  });

  it('price non-negative', async () => {
    const { event } = await firstEvent(db);
    const code = await pgErrorCode(
      db.insert(zones).values({
        eventId: event.id,
        name: 'BAD',
        priceSatang: -1,
        color: '#000000',
        sortOrder: 99,
      }),
    );
    expect(code).toBe('23514');
  });

  it('seat_holds event must match the seat event', async () => {
    const { seats: s } = await firstEvent(db);
    const [otherEvent] = await db
      .select()
      .from(events)
      .where(rawSql`${events.id} <> ${s[0]!.eventId}`)
      .limit(1);
    const code = await pgErrorCode(
      db.insert(seatHolds).values({
        seatId: s[0]!.id,
        eventId: otherEvent!.id,
        holdId: randomUUID(),
        expiresAt: new Date(Date.now() + 600_000),
      }),
    );
    expect(code).toBe('23503');
  });

  it('booking_seats event must match the seat event', async () => {
    const { event, seats: s } = await firstEvent(db);
    const booked = new Set((await db.select().from(bookingSeats)).map((b) => b.seatId));
    const free = s.find((seat) => !booked.has(seat.id))!;
    const [otherEvent] = await db
      .select()
      .from(events)
      .where(rawSql`${events.id} <> ${event.id}`)
      .limit(1);
    const [booking] = await db.insert(bookings).values(bookingRow(event.id)).returning();
    const code = await pgErrorCode(
      db.insert(bookingSeats).values({
        bookingId: booking!.id,
        seatId: free.id,
        eventId: otherEvent!.id,
      }),
    );
    expect(code).toBe('23503');
  });

  it('booking_seats event must match the booking event', async () => {
    const { event, seats: s } = await firstEvent(db);
    const booked = new Set((await db.select().from(bookingSeats)).map((b) => b.seatId));
    const free = s.find((seat) => !booked.has(seat.id))!;
    const [otherEvent] = await db
      .select()
      .from(events)
      .where(rawSql`${events.id} <> ${event.id}`)
      .limit(1);
    // Booking belongs to another event, seat + event_id belong to the first event.
    const [booking] = await db.insert(bookings).values(bookingRow(otherEvent!.id)).returning();
    const code = await pgErrorCode(
      db
        .insert(bookingSeats)
        .values({ bookingId: booking!.id, seatId: free.id, eventId: event.id }),
    );
    expect(code).toBe('23503');
  });

  it('seats zone must match the seat event', async () => {
    const { event, zones: z } = await firstEvent(db);
    const [otherEvent] = await db
      .select()
      .from(events)
      .where(rawSql`${events.id} <> ${event.id}`)
      .limit(1);
    const code = await pgErrorCode(
      db
        .insert(seats)
        .values({ eventId: otherEvent!.id, zoneId: z[0]!.id, rowLabel: 'Z', number: 1 }),
    );
    expect(code).toBe('23503');
  });

  it('seats unique per zone, row and number', async () => {
    const { seats: s } = await firstEvent(db);
    const seat = s[0]!;
    const code = await pgErrorCode(
      db.insert(seats).values({
        eventId: seat.eventId,
        zoneId: seat.zoneId,
        rowLabel: seat.rowLabel,
        number: seat.number,
      }),
    );
    expect(code).toBe('23505');
  });
});

describe('shared contract', () => {
  it('payment_method values match @omega/shared PaymentMethod', async () => {
    const { PaymentMethod } = await import('@omega/shared');
    expect(bookings.paymentMethod.enumValues).toEqual(PaymentMethod.options);
  });
});

describe('payment method CHECK source', () => {
  it('only allows plain identifiers, so building the CHECK with sql.raw is safe', async () => {
    const { assertSqlIdentifiers } = await import('../src/db/schema');
    expect(() => assertSqlIdentifiers(['promptpay', 'mobile_banking'])).not.toThrow();
    expect(() => assertSqlIdentifiers(["cash') or (1=1"])).toThrow(/unsafe/);
  });
});
