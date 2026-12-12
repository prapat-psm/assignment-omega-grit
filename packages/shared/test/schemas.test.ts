import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  ApiErrorBody,
  CreateBookingRequest,
  CreateHoldRequest,
  HOLD_TTL_MS,
  MAX_SEATS_PER_BOOKING,
  PaymentMethod,
  SeatStatus,
} from '../src';

const ids = (n: number) => Array.from({ length: n }, () => randomUUID());
const hold = (seatIds: string[]) => ({ eventId: randomUUID(), zoneId: randomUUID(), seatIds });

describe('constants', () => {
  it('holds seats for 10 minutes, max 6 seats', () => {
    expect(HOLD_TTL_MS).toBe(600_000);
    expect(MAX_SEATS_PER_BOOKING).toBe(6);
  });
});

describe('CreateHoldRequest', () => {
  it('accepts 1 to 6 unique uuids', () => {
    expect(CreateHoldRequest.safeParse(hold(ids(1))).success).toBe(true);
    expect(CreateHoldRequest.safeParse(hold(ids(6))).success).toBe(true);
  });

  it('rejects 0 seats', () => {
    expect(CreateHoldRequest.safeParse(hold([])).success).toBe(false);
  });

  it('rejects 7 seats', () => {
    expect(CreateHoldRequest.safeParse(hold(ids(7))).success).toBe(false);
  });

  it('rejects duplicate seatIds', () => {
    const id = randomUUID();
    expect(CreateHoldRequest.safeParse(hold([id, id])).success).toBe(false);
  });

  it('rejects non-uuid ids', () => {
    expect(CreateHoldRequest.safeParse(hold(['seat-1'])).success).toBe(false);
    expect(CreateHoldRequest.safeParse({ ...hold(ids(1)), eventId: 'x' }).success).toBe(false);
  });
});

describe('CreateBookingRequest', () => {
  const valid = {
    holdId: randomUUID(),
    customerName: '  Somchai Jaidee  ',
    email: 'somchai@example.com',
    phone: '0812345678',
    paymentMethod: 'promptpay',
  };

  it('accepts a valid request and trims the name', () => {
    const result = CreateBookingRequest.parse(valid);
    expect(result.customerName).toBe('Somchai Jaidee');
  });

  it('accepts a 9-digit phone', () => {
    expect(CreateBookingRequest.safeParse({ ...valid, phone: '021234567' }).success).toBe(true);
  });

  it('rejects a bad phone', () => {
    expect(CreateBookingRequest.safeParse({ ...valid, phone: '12345' }).success).toBe(false);
  });

  it('rejects a bad email', () => {
    expect(CreateBookingRequest.safeParse({ ...valid, email: 'nope' }).success).toBe(false);
  });

  it('rejects a blank name', () => {
    expect(CreateBookingRequest.safeParse({ ...valid, customerName: '   ' }).success).toBe(false);
  });

  it('rejects a name over 100 chars', () => {
    expect(
      CreateBookingRequest.safeParse({ ...valid, customerName: 'a'.repeat(101) }).success,
    ).toBe(false);
  });

  it('rejects an unknown payment method', () => {
    expect(CreateBookingRequest.safeParse({ ...valid, paymentMethod: 'cash' }).success).toBe(false);
  });
});

describe('enums', () => {
  it('lists seat statuses and payment methods', () => {
    expect(SeatStatus.options).toEqual(['available', 'held', 'booked']);
    expect(PaymentMethod.options).toEqual(['promptpay', 'card', 'mobile_banking']);
  });
});

describe('ApiErrorBody', () => {
  it.each([
    'VALIDATION',
    'UNAUTHORIZED',
    'NOT_FOUND',
    'SEATS_UNAVAILABLE',
    'HOLD_EXPIRED',
    'INTERNAL',
  ])('parses code %s', (code) => {
    expect(ApiErrorBody.safeParse({ error: { code, message: 'x' } }).success).toBe(true);
  });

  it('rejects an unknown code', () => {
    expect(ApiErrorBody.safeParse({ error: { code: 'TEAPOT', message: 'x' } }).success).toBe(false);
  });
});
