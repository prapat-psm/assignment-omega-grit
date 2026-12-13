import { ApiErrorBody, Booking, Seat, type SeatChangeEvent } from '@omega/shared';
import { count, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp, type AppDeps, type Notifier } from '../src/app';
import type { DrizzleDb } from '../src/db/client';
import { bookings, seatHolds } from '../src/db/schema';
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
beforeEach(async () => {
  notified = [];
  await resetDb(db);
});

const contact = {
  customerName: 'Somchai Jaidee',
  email: 'somchai@example.com',
  phone: '0812345678',
};

/** Hold 2 free VIP seats of the first event; `at` in the past makes an already expired hold. */
async function holdTwoVipSeats(at = new Date()) {
  const { event, vip, free } = await vipSeats(db);
  const seatIds = [free[0]!.id, free[1]!.id];
  const hold = await createHold(db, { eventId: event.id, zoneId: vip.id, seatIds }, at);
  return { event, vip, seatIds, hold };
}

function postBooking(body: unknown) {
  return app().request('/bookings', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function bookingCount() {
  const [row] = await db.select({ n: count() }).from(bookings);
  return row!.n;
}

async function errorOf(res: Response) {
  return ApiErrorBody.parse(await res.json()).error;
}

describe('POST /bookings', () => {
  it('books the held seats: 201 with an OMG- code, seats booked, hold gone', async () => {
    const { event, vip, seatIds, hold } = await holdTwoVipSeats();

    const res = await postBooking({ holdId: hold.holdId, ...contact, paymentMethod: 'promptpay' });

    expect(res.status).toBe(201);
    const booking = Booking.parse(await res.json());
    expect(booking.code).toMatch(/^OMG-/);
    expect(booking.totalSatang).toBe(1_300_000);
    expect(booking.paymentMethod).toBe('promptpay');
    expect(booking.event.id).toBe(event.id);
    expect(booking.zone).toEqual({ name: 'VIP' });
    expect(booking.seats).toHaveLength(2);

    const [stored] = await db.select().from(bookings).where(eq(bookings.code, booking.code));
    expect(stored?.paymentMethod).toBe('promptpay');
    expect(await db.select().from(seatHolds).where(eq(seatHolds.holdId, hold.holdId))).toEqual([]);

    const seatsRes = await app().request(`/events/${event.slug}/zones/${vip.id}/seats`);
    const status = new Map(
      Seat.array()
        .parse(await seatsRes.json())
        .map((s) => [s.id, s.status]),
    );
    expect(seatIds.map((id) => status.get(id))).toEqual(['booked', 'booked']);
    expect(notified).toHaveLength(1);
    expect(notified[0]).toMatchObject({ eventId: event.id, status: 'booked' });
    expect([...notified[0]!.seatIds].sort()).toEqual([...seatIds].sort());
  });

  it('rejects paymentMethod cash with 400 VALIDATION', async () => {
    const { hold } = await holdTwoVipSeats();
    const before = await bookingCount();

    const res = await postBooking({ holdId: hold.holdId, ...contact, paymentMethod: 'cash' });

    expect(res.status).toBe(400);
    expect((await errorOf(res)).code).toBe('VALIDATION');
    expect(await bookingCount()).toBe(before);
  });

  it('returns the same booking with 200 when the same body is sent again', async () => {
    const { hold } = await holdTwoVipSeats();
    const body = { holdId: hold.holdId, ...contact, paymentMethod: 'promptpay' };
    const first = Booking.parse(await (await postBooking(body)).json());
    const before = await bookingCount();

    const res = await postBooking(body);

    expect(res.status).toBe(200);
    expect(Booking.parse(await res.json()).code).toBe(first.code);
    expect(await bookingCount()).toBe(before);
    expect(notified).toHaveLength(1);
  });

  it('creates exactly one booking for 10 parallel identical submits', async () => {
    const { hold } = await holdTwoVipSeats();
    const before = await bookingCount();
    const body = { holdId: hold.holdId, ...contact, paymentMethod: 'promptpay' };

    const res = await Promise.all(Array.from({ length: 10 }, () => postBooking(body)));

    expect(res.map((r) => r.status).sort()).toEqual([
      200, 200, 200, 200, 200, 200, 200, 200, 200, 201,
    ]);
    const codes = await Promise.all(res.map(async (r) => Booking.parse(await r.json()).code));
    expect(new Set(codes).size).toBe(1);
    expect(await bookingCount()).toBe(before + 1);
  });

  it('answers 410 HOLD_EXPIRED for an expired hold and books nothing', async () => {
    const { hold } = await holdTwoVipSeats(minutesAgo(11));
    const before = await bookingCount();

    const res = await postBooking({ holdId: hold.holdId, ...contact, paymentMethod: 'promptpay' });

    expect(res.status).toBe(410);
    expect((await errorOf(res)).code).toBe('HOLD_EXPIRED');
    expect(await bookingCount()).toBe(before);
    expect(notified).toEqual([]);
  });

  it('answers 410 when an expired hold lost a seat to someone else: all seats or none', async () => {
    const { event, vip, seatIds, hold } = await holdTwoVipSeats(minutesAgo(11));
    // createHold clears expired holds on the seats it takes, so the old hold keeps only 1 row.
    const other = await createHold(db, {
      eventId: event.id,
      zoneId: vip.id,
      seatIds: [seatIds[0]!],
    });
    const before = await bookingCount();

    const res = await postBooking({ holdId: hold.holdId, ...contact, paymentMethod: 'promptpay' });

    expect(res.status).toBe(410);
    expect((await errorOf(res)).code).toBe('HOLD_EXPIRED');
    expect(await bookingCount()).toBe(before);
    const rows = await db.select().from(seatHolds).where(eq(seatHolds.holdId, other.holdId));
    expect(rows.map((r) => r.seatId)).toEqual([seatIds[0]]);
  });

  it('answers 410 HOLD_EXPIRED for an unknown holdId', async () => {
    const res = await postBooking({
      holdId: crypto.randomUUID(),
      ...contact,
      paymentMethod: 'promptpay',
    });

    expect(res.status).toBe(410);
    expect((await errorOf(res)).code).toBe('HOLD_EXPIRED');
  });
});

describe('GET /bookings/:code', () => {
  it('returns the booking with masked email and phone and no raw contact', async () => {
    const { hold } = await holdTwoVipSeats();
    const created = Booking.parse(
      await (
        await postBooking({ holdId: hold.holdId, ...contact, paymentMethod: 'promptpay' })
      ).json(),
    );

    const res = await app().request(`/bookings/${created.code}`);

    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    const booking = Booking.parse(json);
    expect(booking.code).toBe(created.code);
    expect(booking.emailMasked).toBe('so***@example.com');
    expect(booking.phoneMasked).toBe('08*****678');
    expect(json).not.toHaveProperty('email');
    expect(json).not.toHaveProperty('phone');
    expect(JSON.stringify(json)).not.toContain('somchai@');
    expect(JSON.stringify(json)).not.toContain('0812345678');
  });

  it('finds a booking typed in lower case with spaces around it', async () => {
    const { hold } = await holdTwoVipSeats();
    const created = Booking.parse(
      await (
        await postBooking({ holdId: hold.holdId, ...contact, paymentMethod: 'promptpay' })
      ).json(),
    );

    const res = await app().request(
      `/bookings/${encodeURIComponent(` ${created.code.toLowerCase()} `)}`,
    );

    expect(res.status).toBe(200);
    expect(Booking.parse(await res.json()).code).toBe(created.code);
  });

  it('answers 404 NOT_FOUND for an unknown code', async () => {
    const res = await app().request('/bookings/OMG-ZZZZZZ');

    expect(res.status).toBe(404);
    expect((await errorOf(res)).code).toBe('NOT_FOUND');
  });
});
