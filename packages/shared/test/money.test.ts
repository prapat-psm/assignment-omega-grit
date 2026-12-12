import { describe, expect, it } from 'vitest';
import { formatSatang } from '../src/money';

describe('formatSatang', () => {
  it('shows whole baht without decimals', () => {
    expect(formatSatang(650000)).toBe('฿6,500');
  });

  it('shows 2 decimals when there are satang', () => {
    expect(formatSatang(650050)).toBe('฿6,500.50');
    expect(formatSatang(5)).toBe('฿0.05');
  });

  it('shows zero', () => {
    expect(formatSatang(0)).toBe('฿0');
  });

  it('rejects non-integer satang', () => {
    expect(() => formatSatang(1.5)).toThrow(RangeError);
  });
});
