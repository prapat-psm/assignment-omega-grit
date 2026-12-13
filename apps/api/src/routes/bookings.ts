import { CreateBookingRequest } from '@omega/shared';
import { Hono } from 'hono';
import { z } from 'zod';
import type { Notifier } from '../app';
import type { DrizzleDb } from '../db/client';
import { parseInput } from '../lib/errors';
import { notifySafely } from '../lib/notify';
import { confirmBooking, getBookingByCode } from '../services/bookings';

// Codes are upper case; people may type them in lower case or paste them with spaces.
const BookingCode = z.string().trim().toUpperCase().min(1).max(32);

export function bookingRoutes(db: DrizzleDb, notifier: Notifier) {
  return new Hono()
    .post('/bookings', async (c) => {
      const body: unknown = await c.req.json().catch(() => undefined);
      const { booking, created, seatIds } = await confirmBooking(
        db,
        parseInput(CreateBookingRequest, body),
      );
      if (!created) return c.json(booking, 200);
      await notifySafely(notifier, { eventId: booking.event.id, seatIds, status: 'booked' });
      return c.json(booking, 201);
    })
    .get('/bookings/:code', async (c) =>
      c.json(await getBookingByCode(db, parseInput(BookingCode, c.req.param('code')))),
    );
}
