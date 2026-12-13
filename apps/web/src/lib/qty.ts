import { MAX_SEATS_PER_BOOKING } from '@omega/shared';

/** `?qty=` from the zone step. Anything odd falls back to 1; never above the booking limit. */
export function parseQty(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) ? Math.min(Math.max(n, 1), MAX_SEATS_PER_BOOKING) : 1;
}
