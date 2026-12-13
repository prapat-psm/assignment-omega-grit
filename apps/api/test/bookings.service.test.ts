import { generateBookingCode } from '@omega/shared';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DrizzleDb } from '../src/db/client';
import { bookings } from '../src/db/schema';
import { confirmBooking } from '../src/services/bookings';
import { createHold } from '../src/services/holds';
import { closeTestDb, getTestDb, resetDb, vipSeats } from './helpers';

// Spy on the code generator so a test can force a collision; everything else stays real.
vi.mock(import('@omega/shared'), async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, generateBookingCode: vi.fn(actual.generateBookingCode) };
});

let db: DrizzleDb;

beforeAll(async () => {
  db = (await getTestDb()).db;
});
afterAll(closeTestDb);
afterEach(() => vi.restoreAllMocks());
beforeEach(() => resetDb(db));

const contact = {
  customerName: 'Somchai Jaidee',
  email: 'somchai@example.com',
  phone: '0812345678',
  paymentMethod: 'promptpay' as const,
};

async function newHold() {
  const { event, vip, free } = await vipSeats(db);
  return createHold(db, { eventId: event.id, zoneId: vip.id, seatIds: [free[0]!.id] });
}

async function seedCode() {
  const [row] = await db.select({ code: bookings.code }).from(bookings).limit(1);
  return row!.code;
}

describe('confirmBooking: booking code', () => {
  it('draws a new code when the first one is already taken', async () => {
    const hold = await newHold();
    const taken = await seedCode();
    vi.mocked(generateBookingCode).mockReturnValueOnce(taken).mockReturnValueOnce('OMG-FRESH2');

    const { booking, created } = await confirmBooking(db, { holdId: hold.holdId, ...contact });

    expect(created).toBe(true);
    expect(booking.code).toBe('OMG-FRESH2');
  });

  it('gives up after 3 collisions and books nothing', async () => {
    const hold = await newHold();
    const taken = await seedCode();
    vi.mocked(generateBookingCode).mockReturnValue(taken);

    await expect(confirmBooking(db, { holdId: hold.holdId, ...contact })).rejects.toThrow(
      /collided 3 times/,
    );
    vi.mocked(generateBookingCode).mockReset();
    expect(await db.select().from(bookings).where(eq(bookings.holdId, hold.holdId))).toEqual([]);
  });
});

describe('confirmBooking: lost the race on bookings.hold_id', () => {
  const uniqueViolation = Object.assign(new Error('Failed query'), {
    cause: { code: '23505', constraint_name: 'bookings_hold_id_unique' },
  });

  it('returns the winning booking with created false', async () => {
    const hold = await newHold();
    const winner = await confirmBooking(db, { holdId: hold.holdId, ...contact });
    vi.spyOn(db, 'transaction').mockRejectedValueOnce(uniqueViolation);

    const result = await confirmBooking(db, { holdId: hold.holdId, ...contact });

    expect(result).toEqual({ booking: winner.booking, created: false, seatIds: [] });
  });

  it('answers 410 when no booking can be found after all', async () => {
    vi.spyOn(db, 'transaction').mockRejectedValueOnce(uniqueViolation);

    await expect(
      confirmBooking(db, { holdId: crypto.randomUUID(), ...contact }),
    ).rejects.toMatchObject({ status: 410, code: 'HOLD_EXPIRED' });
  });

  it('rethrows any other database error', async () => {
    const other = Object.assign(new Error('Failed query'), {
      cause: { code: '23505', constraint_name: 'booking_seats_seat_id_unique' },
    });
    vi.spyOn(db, 'transaction').mockRejectedValueOnce(other);

    await expect(confirmBooking(db, { holdId: crypto.randomUUID(), ...contact })).rejects.toBe(
      other,
    );
  });
});
