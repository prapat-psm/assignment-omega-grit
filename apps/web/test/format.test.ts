import { describe, expect, it } from 'vitest';
import { formatEventDate } from '@/lib/format';

describe('formatEventDate', () => {
  it('prints Bangkok time with a Thai weekday and month and a Gregorian year', () => {
    expect(formatEventDate('2026-12-19T12:00:00Z')).toBe('ส. 19 ธ.ค. 2026 · 19:00');
  });

  it('reads the offset in the ISO string', () => {
    expect(formatEventDate('2027-01-16T19:00:00+07:00')).toBe('ส. 16 ม.ค. 2027 · 19:00');
  });

  it('rolls over to the next Bangkok day after 17:00 UTC', () => {
    expect(formatEventDate('2026-12-31T17:30:00Z')).toBe('ศ. 1 ม.ค. 2027 · 00:30');
  });

  it('throws on a value that is not a date', () => {
    expect(() => formatEventDate('soon')).toThrow(RangeError);
  });
});
