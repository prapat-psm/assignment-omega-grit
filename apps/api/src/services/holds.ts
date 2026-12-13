import { HOLD_TTL_MS, type CreateHoldRequest, type Hold } from '@omega/shared';
import { and, asc, eq, inArray, lte } from 'drizzle-orm';
import type { DrizzleDb } from '../db/client';
import { bookingSeats, events, seatHolds, seats, zones } from '../db/schema';
import { ApiError } from '../lib/errors';

export interface SeatRelease {
  eventId: string;
  seatIds: string[];
}

/**
 * Hold 1-6 seats of one zone for HOLD_TTL_MS (spec §10), all or nothing, in one transaction:
 * 1. lock the seat rows (ordered by id, so overlapping requests can't deadlock) and check that
 *    every seat exists and is in this zone and event, else 400
 * 2. delete expired holds on those seats
 * 3. any seat already booked ➝ 409
 * 4. INSERT ... ON CONFLICT (seat_id) DO NOTHING: the seat_holds primary key is what really
 *    stops two holds on one seat; fewer rows back ➝ 409 and the throw rolls everything back
 */
export async function createHold(
  db: DrizzleDb,
  input: CreateHoldRequest,
  now = new Date(),
): Promise<Hold> {
  const { eventId, zoneId, seatIds } = input;
  const expiresAt = new Date(now.getTime() + HOLD_TTL_MS);
  const holdId = crypto.randomUUID();

  return db.transaction(async (tx) => {
    const found = await tx
      .select({ id: seats.id, zoneId: seats.zoneId, eventId: seats.eventId })
      .from(seats)
      .where(inArray(seats.id, seatIds))
      .orderBy(asc(seats.id))
      .for('update');
    const wrong = seatIds.filter(
      (id) => !found.some((s) => s.id === id && s.zoneId === zoneId && s.eventId === eventId),
    );
    if (wrong.length > 0) {
      throw new ApiError(400, 'VALIDATION', 'Some seats are not in this zone', {
        invalidSeatIds: wrong,
      });
    }

    await tx
      .delete(seatHolds)
      .where(and(inArray(seatHolds.seatId, seatIds), lte(seatHolds.expiresAt, now)));

    const booked = await tx
      .select({ id: bookingSeats.seatId })
      .from(bookingSeats)
      .where(inArray(bookingSeats.seatId, seatIds));
    if (booked.length > 0) throw seatsUnavailable(booked.map((b) => b.id));

    const inserted = await tx
      .insert(seatHolds)
      .values(seatIds.map((seatId) => ({ seatId, holdId, eventId, expiresAt })))
      .onConflictDoNothing({ target: seatHolds.seatId })
      .returning({ id: seatHolds.seatId });
    if (inserted.length < seatIds.length) {
      const got = new Set(inserted.map((r) => r.id));
      throw seatsUnavailable(seatIds.filter((id) => !got.has(id)));
    }

    return (await readHold(tx, holdId, now))!;
  });
}

function seatsUnavailable(unavailableSeatIds: string[]) {
  return new ApiError(409, 'SEATS_UNAVAILABLE', 'Some seats were just taken', {
    unavailableSeatIds,
  });
}

/**
 * The active hold, or:
 * - 410 HOLD_EXPIRED: it expired and the sweeper has not deleted its rows yet
 * - 404 NOT_FOUND: never existed, released, or expired and already swept (within 30 s)
 * We keep no tombstone, so clients must treat 404 and 410 the same way: "this hold is gone,
 * pick seats again". POST /bookings (Task 5) answers 410 for both cases.
 */
export async function getHold(db: DrizzleDb, holdId: string, now = new Date()): Promise<Hold> {
  const hold = await readHold(db, holdId, now);
  if (!hold) throw new ApiError(404, 'NOT_FOUND', 'Hold not found');
  if (Date.parse(hold.expiresAt) <= now.getTime()) {
    throw new ApiError(410, 'HOLD_EXPIRED', 'Hold has expired');
  }
  return hold;
}

type Tx = Parameters<Parameters<DrizzleDb['transaction']>[0]>[0];

async function readHold(db: DrizzleDb | Tx, holdId: string, now: Date): Promise<Hold | null> {
  const rows = await db
    .select({
      seatId: seats.id,
      rowLabel: seats.rowLabel,
      number: seats.number,
      eventId: seatHolds.eventId,
      eventSlug: events.slug,
      eventTitle: events.title,
      zoneId: zones.id,
      zoneName: zones.name,
      priceSatang: zones.priceSatang,
      expiresAt: seatHolds.expiresAt,
    })
    .from(seatHolds)
    .innerJoin(seats, eq(seats.id, seatHolds.seatId))
    .innerJoin(zones, eq(zones.id, seats.zoneId))
    .innerJoin(events, eq(events.id, seatHolds.eventId))
    .where(eq(seatHolds.holdId, holdId))
    .orderBy(asc(seats.rowLabel), asc(seats.number));
  const first = rows[0];
  if (!first) return null;
  return {
    holdId,
    eventId: first.eventId,
    zoneId: first.zoneId,
    event: { slug: first.eventSlug, title: first.eventTitle },
    seats: rows.map((r) => ({ id: r.seatId, rowLabel: r.rowLabel, number: r.number })),
    zone: { name: first.zoneName, priceSatang: first.priceSatang },
    totalSatang: first.priceSatang * rows.length,
    expiresAt: first.expiresAt.toISOString(),
    serverNow: now.toISOString(),
  };
}

/** Delete a hold (user went back). Idempotent: null when there was nothing to release. */
export async function releaseHold(db: DrizzleDb, holdId: string): Promise<SeatRelease | null> {
  const rows = await db
    .delete(seatHolds)
    .where(eq(seatHolds.holdId, holdId))
    .returning({ seatId: seatHolds.seatId, eventId: seatHolds.eventId });
  const first = rows[0];
  return first ? { eventId: first.eventId, seatIds: rows.map((r) => r.seatId) } : null;
}

/**
 * Delete expired holds so realtime clients hear about them. Not needed for correctness:
 * seat status already treats an expired hold as available.
 */
export async function sweepExpiredHolds(db: DrizzleDb, now = new Date()): Promise<SeatRelease[]> {
  const rows = await db
    .delete(seatHolds)
    .where(lte(seatHolds.expiresAt, now))
    .returning({ seatId: seatHolds.seatId, eventId: seatHolds.eventId });
  const byEvent = new Map<string, string[]>();
  for (const r of rows) byEvent.set(r.eventId, [...(byEvent.get(r.eventId) ?? []), r.seatId]);
  return [...byEvent].map(([eventId, seatIds]) => ({ eventId, seatIds }));
}
