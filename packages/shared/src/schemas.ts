import { z } from 'zod';
import { MAX_SEATS_PER_BOOKING } from './constants';

const satang = z.number().int().nonnegative();
const isoDateTime = z.iso.datetime({ offset: true });

export const SeatStatus = z.enum(['available', 'held', 'booked']);
export type SeatStatus = z.infer<typeof SeatStatus>;

export const PaymentMethod = z.enum(['promptpay', 'card', 'mobile_banking']);
export type PaymentMethod = z.infer<typeof PaymentMethod>;

export const EventSummary = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  artist: z.string(),
  venue: z.string(),
  startsAt: isoDateTime,
  posterUrl: z.string(),
  minPriceSatang: satang,
});
export type EventSummary = z.infer<typeof EventSummary>;

export const ZoneWithAvailability = z.object({
  id: z.uuid(),
  name: z.string(),
  priceSatang: satang,
  color: z.string(),
  sortOrder: z.number().int(),
  totalSeats: z.number().int().nonnegative(),
  availableSeats: z.number().int().nonnegative(),
});
export type ZoneWithAvailability = z.infer<typeof ZoneWithAvailability>;

export const EventDetail = EventSummary.extend({
  description: z.string(),
  zones: z.array(ZoneWithAvailability),
});
export type EventDetail = z.infer<typeof EventDetail>;

export const Seat = z.object({
  id: z.uuid(),
  rowLabel: z.string(),
  number: z.number().int().positive(),
  status: SeatStatus,
});
export type Seat = z.infer<typeof Seat>;

export const CreateHoldRequest = z.object({
  eventId: z.uuid(),
  zoneId: z.uuid(),
  seatIds: z
    .array(z.uuid())
    .min(1)
    .max(MAX_SEATS_PER_BOOKING)
    .refine((ids) => new Set(ids).size === ids.length, { message: 'seatIds must be unique' }),
});
export type CreateHoldRequest = z.infer<typeof CreateHoldRequest>;

export const Hold = z.object({
  holdId: z.uuid(),
  eventId: z.uuid(),
  zoneId: z.uuid(),
  event: z.object({ slug: z.string(), title: z.string() }),
  seats: z.array(Seat.pick({ id: true, rowLabel: true, number: true })),
  zone: z.object({ name: z.string(), priceSatang: satang }),
  totalSatang: satang,
  expiresAt: isoDateTime,
  serverNow: isoDateTime,
});
export type Hold = z.infer<typeof Hold>;

export const CreateBookingRequest = z.object({
  holdId: z.uuid(),
  customerName: z.string().trim().min(1).max(100),
  email: z.email(),
  phone: z.string().regex(/^0\d{8,9}$/, 'phone must be 9-10 digits starting with 0'),
  paymentMethod: PaymentMethod,
});
export type CreateBookingRequest = z.infer<typeof CreateBookingRequest>;

export const ContactInfo = CreateBookingRequest.omit({ holdId: true, paymentMethod: true });
export type ContactInfo = z.infer<typeof ContactInfo>;

export const Booking = z.object({
  code: z.string(),
  event: EventSummary,
  zone: z.object({ name: z.string() }),
  seats: z.array(Seat.pick({ rowLabel: true, number: true })),
  customerName: z.string(),
  emailMasked: z.string(),
  phoneMasked: z.string(),
  totalSatang: satang,
  paymentMethod: PaymentMethod,
  createdAt: isoDateTime,
});
export type Booking = z.infer<typeof Booking>;

export const SeatChangeEvent = z.object({
  eventId: z.uuid(),
  seatIds: z.array(z.uuid()),
  status: SeatStatus,
});
export type SeatChangeEvent = z.infer<typeof SeatChangeEvent>;

export const ErrorCode = z.enum([
  'VALIDATION',
  'UNAUTHORIZED',
  'NOT_FOUND',
  'SEATS_UNAVAILABLE',
  'HOLD_EXPIRED',
  'INTERNAL',
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ApiErrorBody = z.object({
  error: z.object({
    code: ErrorCode,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBody>;
