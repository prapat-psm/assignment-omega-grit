import { PaymentMethod } from '@omega/shared';
import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Tables from spec §9. Double booking is blocked by the database itself:
 * - seat_holds.seat_id is the PK  -> a seat can have only one active hold
 * - booking_seats.seat_id UNIQUE  -> a seat can be booked only once
 * - bookings.hold_id UNIQUE       -> a retried checkout creates one booking
 * - composite FKs on event_id -> a hold/booking can't mix seats or bookings of another event
 */

/**
 * DDL (CHECK) can't take bind parameters, so the allowed values are inlined with sql.raw.
 * That is only safe for our own constants: refuse anything that isn't a plain identifier.
 */
export function assertSqlIdentifiers(values: readonly string[]): void {
  for (const v of values) {
    if (!/^[a-z_]+$/.test(v)) throw new Error(`unsafe value for a SQL CHECK: ${v}`);
  }
}

/** Non-empty tuple type Drizzle's text enum needs; values come from @omega/shared. */
const PAYMENT_METHODS = PaymentMethod.options as [PaymentMethod, ...PaymentMethod[]];
assertSqlIdentifiers(PAYMENT_METHODS);

const id = () =>
  uuid('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`);
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const events = pgTable('events', {
  id: id(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  artist: text('artist').notNull(),
  venue: text('venue').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  posterUrl: text('poster_url').notNull(),
  description: text('description').notNull(),
});

export const zones = pgTable(
  'zones',
  {
    id: id(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    priceSatang: integer('price_satang').notNull(),
    color: text('color').notNull(),
    sortOrder: integer('sort_order').notNull(),
  },
  (t) => [
    index('zones_event_id_idx').on(t.eventId),
    // Target for seats_zone_event_fk.
    unique('zones_id_event_id_unique').on(t.id, t.eventId),
    check('zones_price_satang_non_negative', sql`${t.priceSatang} >= 0`),
  ],
);

export const seats = pgTable(
  'seats',
  {
    id: id(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    zoneId: uuid('zone_id').notNull(),
    rowLabel: text('row_label').notNull(),
    number: integer('number').notNull(),
  },
  (t) => [
    foreignKey({
      name: 'seats_zone_event_fk',
      columns: [t.zoneId, t.eventId],
      foreignColumns: [zones.id, zones.eventId],
    }).onDelete('cascade'),
    unique('seats_zone_row_number_unique').on(t.zoneId, t.rowLabel, t.number),
    // Target for the composite FKs below: a hold/booking row's event_id must match its seat.
    unique('seats_id_event_id_unique').on(t.id, t.eventId),
    index('seats_event_id_idx').on(t.eventId),
  ],
);

/**
 * Note: the DB can't stop a hold on a seat that is already in booking_seats (two tables).
 * The holds service (Task 4) must check booking_seats inside the same transaction.
 */
export const seatHolds = pgTable(
  'seat_holds',
  {
    seatId: uuid('seat_id').primaryKey(),
    holdId: uuid('hold_id').notNull(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    foreignKey({
      name: 'seat_holds_seat_event_fk',
      columns: [t.seatId, t.eventId],
      foreignColumns: [seats.id, seats.eventId],
    }).onDelete('cascade'),
    index('seat_holds_hold_id_idx').on(t.holdId),
    index('seat_holds_expires_at_idx').on(t.expiresAt),
  ],
);

export const bookings = pgTable(
  'bookings',
  {
    id: id(),
    code: text('code').notNull().unique(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    holdId: uuid('hold_id').notNull().unique(),
    customerName: text('customer_name').notNull(),
    email: text('email').notNull(),
    phone: text('phone').notNull(),
    totalSatang: integer('total_satang').notNull(),
    // Allowed values come from @omega/shared so the API schema and the DB can't drift.
    paymentMethod: text('payment_method', { enum: PAYMENT_METHODS }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      'bookings_payment_method_check',
      sql`${t.paymentMethod} in (${sql.raw(PAYMENT_METHODS.map((m) => `'${m}'`).join(', '))})`,
    ),
    check('bookings_total_satang_non_negative', sql`${t.totalSatang} >= 0`),
    // Target for booking_seats_booking_event_fk.
    unique('bookings_id_event_id_unique').on(t.id, t.eventId),
  ],
);

export const bookingSeats = pgTable(
  'booking_seats',
  {
    bookingId: uuid('booking_id').notNull(),
    seatId: uuid('seat_id').notNull().unique('booking_seats_seat_id_unique'),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
  },
  (t) => [
    foreignKey({
      name: 'booking_seats_booking_event_fk',
      columns: [t.bookingId, t.eventId],
      foreignColumns: [bookings.id, bookings.eventId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'booking_seats_seat_event_fk',
      columns: [t.seatId, t.eventId],
      foreignColumns: [seats.id, seats.eventId],
    }).onDelete('cascade'),
    index('booking_seats_booking_id_idx').on(t.bookingId),
  ],
);
