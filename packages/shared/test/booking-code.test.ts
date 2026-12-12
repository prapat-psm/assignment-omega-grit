import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateBookingCode } from '../src/booking-code';

describe('generateBookingCode', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is OMG- plus 6 chars without look-alike characters', () => {
    expect(generateBookingCode()).toMatch(/^OMG-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  });

  it('is almost always unique over 1,000 calls', () => {
    const codes = new Set(Array.from({ length: 1000 }, generateBookingCode));
    expect(codes.size).toBeGreaterThan(990);
  });

  it('skips bytes at or above the unbiased limit (248) to avoid modulo bias', () => {
    const spy = vi
      .spyOn(crypto, 'getRandomValues')
      .mockImplementationOnce((a) => {
        new Uint8Array(a.buffer).fill(248); // 248 % 31 === 0, must be rejected, not 'A'
        return a;
      })
      .mockImplementationOnce((a) => {
        new Uint8Array(a.buffer).fill(1); // 'B'
        return a;
      });
    expect(generateBookingCode()).toBe('OMG-BBBBBB');
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
