import { describe, expect, it } from 'vitest';
import { parseQty } from '@/lib/qty';

describe('parseQty', () => {
  it.each([
    ['2', 40, 2],
    [['3', '5'], 40, 3],
    ['6', 40, 6],
    ['3', 3, 3],
  ])('turns %j (zone has %i free) into %i', (raw, available, want) => {
    expect(parseQty(raw, available)).toBe(want);
  });

  it.each([
    ['0', 40],
    ['-2', 40],
    ['1.5', 40],
    ['abc', 40],
    ['', 40],
    [undefined, 40],
    ['7', 40], // above MAX_SEATS_PER_BOOKING
    ['9', 40],
    ['4', 3], // more than the zone has left
  ])('rejects %j when the zone has %i free', (raw, available) => {
    expect(parseQty(raw, available)).toBeNull();
  });
});
