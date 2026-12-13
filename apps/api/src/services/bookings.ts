import {
  generateBookingCode,
  maskEmail,
  maskPhone,
  type Booking,
  type CreateBookingRequest,
} from '@omega/shared';
import { asc, eq, inArray, min } from 'drizzle-orm';
import type { DrizzleDb } from '../db/client';
import { bookingSeats, bookings, events, seatHolds, seats, zones } from '../db/schema';
import { ApiError } from '../lib/errors';
import { toSummary } from './events';

/** A booking code is random (31^6 values), so 3 collisions in a row means something is broken. */
const CODE_ATTEMPTS = 3;

export interface BookingResult {
  booking: Booking;
  /** false: this hold was already booked (double submit / retry), `booking` is the old one. */
  created: boolean;
  /** Seats that just became booked, for the realtime notify. Empty when created is false. */
  seatIds: string[];
}

type Tx = Parameters<Parameters<DrizzleDb['transaction']>[0]>[0];

/**
 * Turn a hold into a booking (spec §10), idempotent by hold_id, in one transaction:
 * 0. a booking for this hold already exists ➝ return it (created: false)
 * 1. lock the hold's seat rows (ordered by id, like createHold, so the two can't deadlock),
 *    then the hold rows; none left or expired ➝ 410 HOLD_EXPIRED
 * 2. insert the booking (new code on a code collision, up to 3 tries) and its booking_seats
 * 3. delete the hold rows
 * Parallel submits of one hold queue on the seat locks; the ones that get the locks after the
 * winner committed find the booking at step 1. The bookings.hold_id UNIQUE is the last guard:
 * a violation there means another request won, so we read and return its booking.
 */
export async function confirmBooking(
  db: DrizzleDb,
  input: CreateBookingRequest,
  now = new Date(),
): Promise<BookingResult> {
  try {
    const result = await db.transaction((tx) => bookHold(tx, input, now));
    return { ...result, booking: await getBookingByCode(db, result.code) };
  } catch (err) {
    if (!isHoldAlreadyBooked(err)) throw err;
    return existingBooking(db, input.holdId);
  }
}

async function bookHold(tx: Tx, input: CreateBookingRequest, now: Date) {
  const { holdId } = input;
  const done = await findCodeByHold(tx, holdId);
  if (done) return { code: done, created: false, seatIds: [] };

  const pending = await tx
    .select({ seatId: seatHolds.seatId })
    .from(seatHolds)
    .where(eq(seatHolds.holdId, holdId));
  if (pending.length > 0) {
    await tx
      .select({ id: seats.id })
      .from(seats)
      .where(
        inArray(
          seats.id,
          pending.map((p) => p.seatId),
        ),
      )
      .orderBy(asc(seats.id))
      .for('update');
  }

  const held = await tx
    .select({
      seatId: seatHolds.seatId,
      eventId: seatHolds.eventId,
      expiresAt: seatHolds.expiresAt,
      priceSatang: zones.priceSatang,
    })
    .from(seatHolds)
    .innerJoin(seats, eq(seats.id, seatHolds.seatId))
    .innerJoin(zones, eq(zones.id, seats.zoneId))
    .where(eq(seatHolds.holdId, holdId))
    .orderBy(asc(seatHolds.seatId))
    .for('update', { of: seatHolds });
  const first = held[0];
  if (!first) {
    // Gone while we waited for the locks: booked by a parallel submit, or released/swept.
    const winner = await findCodeByHold(tx, holdId);
    if (winner) return { code: winner, created: false, seatIds: [] };
    throw holdExpired();
  }
  // All seats or none: a hold's rows are deleted together (release, booking), except when it
  // has expired (sweeper, or createHold taking one of its seats). So a hold that lost a seat
  // is always an expired one, and this check rejects it.
  if (first.expiresAt.getTime() <= now.getTime()) throw holdExpired();

  const inserted = await insertBooking(tx, {
    eventId: first.eventId,
    holdId,
    customerName: input.customerName,
    email: input.email,
    phone: input.phone,
    paymentMethod: input.paymentMethod,
    totalSatang: held.reduce((sum, h) => sum + h.priceSatang, 0),
  });
  const seatIds = held.map((h) => h.seatId);
  await tx
    .insert(bookingSeats)
    .values(seatIds.map((seatId) => ({ bookingId: inserted.id, seatId, eventId: first.eventId })));
  await tx.delete(seatHolds).where(eq(seatHolds.holdId, holdId));
  return { code: inserted.code, created: true, seatIds };
}

/** ON CONFLICT (code) DO NOTHING keeps the transaction alive on a code collision, so we retry. */
async function insertBooking(tx: Tx, values: Omit<typeof bookings.$inferInsert, 'code'>) {
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
    const [row] = await tx
      .insert(bookings)
      .values({ ...values, code: generateBookingCode() })
      .onConflictDoNothing({ target: bookings.code })
      .returning({ id: bookings.id, code: bookings.code });
    if (row) return row;
  }
  throw new Error(`booking code collided ${CODE_ATTEMPTS} times in a row`);
}

const holdExpired = () => new ApiError(410, 'HOLD_EXPIRED', 'Hold has expired');

async function findCodeByHold(db: DrizzleDb | Tx, holdId: string): Promise<string | null> {
  const [row] = await db
    .select({ code: bookings.code })
    .from(bookings)
    .where(eq(bookings.holdId, holdId));
  return row?.code ?? null;
}

async function existingBooking(db: DrizzleDb, holdId: string): Promise<BookingResult> {
  const code = await findCodeByHold(db, holdId);
  if (!code) throw holdExpired();
  return { booking: await getBookingByCode(db, code), created: false, seatIds: [] };
}

/** postgres-js error (or Drizzle's wrapper around it) for the bookings.hold_id UNIQUE. */
function isHoldAlreadyBooked(err: unknown): boolean {
  const pgError = (err instanceof Error && err.cause ? err.cause : err) as {
    code?: string;
    constraint_name?: string;
  };
  return pgError?.code === '23505' && pgError.constraint_name === 'bookings_hold_id_unique';
}

/** A booking for the e-ticket page. Contact details are masked here: raw email/phone never leave. */
export async function getBookingByCode(db: DrizzleDb, code: string): Promise<Booking> {
  const [row] = await db
    .select({ booking: bookings, event: events })
    .from(bookings)
    .innerJoin(events, eq(events.id, bookings.eventId))
    .where(eq(bookings.code, code));
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
  const { booking, event } = row;

  const bookedSeats = await db
    .select({ rowLabel: seats.rowLabel, number: seats.number, zoneName: zones.name })
    .from(bookingSeats)
    .innerJoin(seats, eq(seats.id, bookingSeats.seatId))
    .innerJoin(zones, eq(zones.id, seats.zoneId))
    .where(eq(bookingSeats.bookingId, booking.id))
    .orderBy(asc(seats.rowLabel), asc(seats.number));
  const [price] = await db
    .select({ min: min(zones.priceSatang) })
    .from(zones)
    .where(eq(zones.eventId, event.id));

  return {
    code: booking.code,
    event: toSummary(event, price?.min ?? 0),
    zone: { name: bookedSeats[0]?.zoneName ?? '' },
    seats: bookedSeats.map((s) => ({ rowLabel: s.rowLabel, number: s.number })),
    customerName: booking.customerName,
    emailMasked: maskEmail(booking.email),
    phoneMasked: maskPhone(booking.phone),
    totalSatang: booking.totalSatang,
    paymentMethod: booking.paymentMethod,
    createdAt: booking.createdAt.toISOString(),
  };
}
