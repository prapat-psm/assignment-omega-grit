import { describe, expect, it } from 'vitest';
import { generateBookingCode } from '../src/booking-code';

describe('generateBookingCode', () => {
  it('is OMG- plus 6 chars without look-alike characters', () => {
    expect(generateBookingCode()).toMatch(/^OMG-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  });

  it('is almost always unique over 1,000 calls', () => {
    const codes = new Set(Array.from({ length: 1000 }, generateBookingCode));
    expect(codes.size).toBeGreaterThan(990);
  });
});
