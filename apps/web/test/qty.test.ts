import { describe, expect, it } from 'vitest';
import { parseQty } from '@/lib/qty';

describe('parseQty', () => {
  it.each([
    ['2', 2],
    [['3', '5'], 3],
    ['6', 6],
    ['7', 6],
    ['0', 1],
    ['-2', 1],
    ['1.5', 1],
    ['abc', 1],
    [undefined, 1],
  ])('turns %j into %i', (raw, want) => {
    expect(parseQty(raw)).toBe(want);
  });
});
