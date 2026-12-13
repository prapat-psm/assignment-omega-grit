import { MAX_SEATS_PER_BOOKING } from '@omega/shared';

/**
 * `?qty=` from the zone step. Returns the ticket count, or `null` when it is not a whole number
 * from 1 to the booking limit, or more than the zone has left: the page sends the user back to pick again.
 */
export function parseQty(raw: string | string[] | undefined, available: number): number | null {
  const text = Array.isArray(raw) ? raw[0] : raw;
  if (!text) return null;
  const n = Number(text);
  const max = Math.min(MAX_SEATS_PER_BOOKING, available);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
}
