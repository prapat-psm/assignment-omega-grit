import type { EventDetail, EventSummary } from '@omega/shared';
import { and, asc, count, eq, min, sql } from 'drizzle-orm';
import type { DrizzleDb } from '../db/client';
import { bookingSeats, events, seatHolds, seats, zones } from '../db/schema';
import { seatStatusSql } from './seats';

type EventRow = typeof events.$inferSelect;

export function toSummary(row: EventRow, minPriceSatang: number): EventSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    artist: row.artist,
    venue: row.venue,
    startsAt: row.startsAt.toISOString(),
    posterUrl: row.posterUrl,
    minPriceSatang,
  };
}

/** All events, soonest first, each with its cheapest zone price ("เริ่มต้น ฿2,500"). */
export async function listEvents(db: DrizzleDb): Promise<EventSummary[]> {
  const rows = await db
    .select({ event: events, minPrice: min(zones.priceSatang) })
    .from(events)
    .leftJoin(zones, eq(zones.eventId, events.id))
    .groupBy(events.id)
    .orderBy(asc(events.startsAt));
  return rows.map((r) => toSummary(r.event, r.minPrice ?? 0));
}

/** One event with its zones (by sortOrder) and live seat counts, or null if the slug is unknown. */
export async function getEventDetail(db: DrizzleDb, slug: string): Promise<EventDetail | null> {
  const [event] = await db.select().from(events).where(eq(events.slug, slug)).limit(1);
  if (!event) return null;

  // One grouped query for all zones (no query per zone). Same status rule as the seat map.
  const zoneRows = await db
    .select({
      id: zones.id,
      name: zones.name,
      priceSatang: zones.priceSatang,
      color: zones.color,
      sortOrder: zones.sortOrder,
      totalSeats: count(seats.id),
      availableSeats:
        sql<number>`count(${seats.id}) filter (where ${seatStatusSql} = 'available')`.mapWith(
          Number,
        ),
    })
    .from(zones)
    .leftJoin(seats, eq(seats.zoneId, zones.id))
    .leftJoin(bookingSeats, eq(bookingSeats.seatId, seats.id))
    .leftJoin(seatHolds, eq(seatHolds.seatId, seats.id))
    .where(eq(zones.eventId, event.id))
    .groupBy(zones.id)
    .orderBy(asc(zones.sortOrder));

  const minPrice = zoneRows.length ? Math.min(...zoneRows.map((z) => z.priceSatang)) : 0;
  return { ...toSummary(event, minPrice), description: event.description, zones: zoneRows };
}

/** True when the zone belongs to the event with this slug (stops /events/a/zones/<zone of b>). */
export async function findZoneInEvent(
  db: DrizzleDb,
  slug: string,
  zoneId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: zones.id })
    .from(zones)
    .innerJoin(events, eq(events.id, zones.eventId))
    .where(and(eq(events.slug, slug), eq(zones.id, zoneId)))
    .limit(1);
  return row !== undefined;
}

/** The event's id for a slug, or null. Used by the seat stream to pick what to listen to. */
export async function findEventIdBySlug(db: DrizzleDb, slug: string): Promise<string | null> {
  const [row] = await db
    .select({ id: events.id })
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);
  return row?.id ?? null;
}
