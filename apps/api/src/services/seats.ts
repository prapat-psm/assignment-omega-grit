import type { Seat, SeatStatus } from '@omega/shared';
import { asc, eq, sql } from 'drizzle-orm';
import type { DrizzleDb } from '../db/client';
import { bookingSeats, seatHolds, seats } from '../db/schema';

/**
 * Seat status is computed, never stored (spec §9):
 * booked if in booking_seats, held if a hold has not expired yet, otherwise available.
 * Callers must left join booking_seats and seat_holds on the seat.
 * An expired hold row may still exist until the sweeper deletes it, so we compare with now().
 */
export const seatStatusSql = sql<SeatStatus>`case
  when ${bookingSeats.seatId} is not null then 'booked'
  when ${seatHolds.expiresAt} > now() then 'held'
  else 'available' end`;

/** Every seat of one zone with its live status, ordered for the seat map (row, then number). */
export async function getSeatsForZone(db: DrizzleDb, zoneId: string): Promise<Seat[]> {
  return db
    .select({
      id: seats.id,
      rowLabel: seats.rowLabel,
      number: seats.number,
      status: seatStatusSql,
    })
    .from(seats)
    .leftJoin(bookingSeats, eq(bookingSeats.seatId, seats.id))
    .leftJoin(seatHolds, eq(seatHolds.seatId, seats.id))
    .where(eq(seats.zoneId, zoneId))
    .orderBy(asc(seats.rowLabel), asc(seats.number));
}
