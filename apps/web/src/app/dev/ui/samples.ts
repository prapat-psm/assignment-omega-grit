import type { EventSummary, Hold, Seat, SeatStatus, ZoneWithAvailability } from '@omega/shared';

/** Made-up data for the /dev/ui preview only: no API calls (same shapes as test/fixtures.ts). */

export const SAMPLE_EVENT: EventSummary = {
  id: '00000000-0000-4000-8000-0000000000e1',
  slug: 'neon-tide-live-2027',
  title: 'NEON TIDE Live in Bangkok 2027',
  artist: 'Neon Tide',
  venue: 'Impact Arena, Muang Thong Thani',
  startsAt: '2027-01-16T19:00:00+07:00',
  posterUrl: '/posters/neon-tide-live-2027.svg',
  minPriceSatang: 250_000,
};

const zone = (over: Partial<ZoneWithAvailability>): ZoneWithAvailability => ({
  id: '00000000-0000-4000-8000-000000000001',
  name: 'VIP',
  priceSatang: 650_000,
  color: 'rgb(225 29 99)',
  sortOrder: 0,
  totalSeats: 40,
  availableSeats: 28,
  ...over,
});

/** VIP, GOLD (3 left) and SILVER (sold out): every zone look on one map. */
export const SAMPLE_ZONES: ZoneWithAvailability[] = [
  zone({}),
  zone({
    id: '00000000-0000-4000-8000-000000000002',
    name: 'GOLD',
    priceSatang: 450_000,
    color: 'rgb(245 158 11)',
    sortOrder: 1,
    totalSeats: 72,
    availableSeats: 3,
  }),
  zone({
    id: '00000000-0000-4000-8000-000000000003',
    name: 'SILVER',
    priceSatang: 250_000,
    color: 'rgb(148 163 184)',
    sortOrder: 2,
    totalSeats: 112,
    availableSeats: 0,
  }),
];

/** 3 rows × 8 seats with a few held and booked ones. */
const TAKEN: Record<string, SeatStatus> = { A3: 'booked', A4: 'booked', B5: 'held', C1: 'held' };
export const SAMPLE_SEATS: Seat[] = ['A', 'B', 'C'].flatMap((rowLabel, r) =>
  Array.from({ length: 8 }, (_, i) => ({
    id: `00000000-0000-4000-8000-00000000a${r}${String(i + 1).padStart(2, '0')}`,
    rowLabel,
    number: i + 1,
    status: TAKEN[`${rowLabel}${i + 1}`] ?? 'available',
  })),
);

/** Fixed "server now" for the samples (Countdown corrects for the device clock). */
export const SAMPLE_NOW = Date.parse('2027-01-01T12:00:00.000Z');

/** VIP A1 + A2 held, `msLeft` before it ends. */
export function sampleHold(now: number, msLeft: number): Hold {
  const [a1, a2] = SAMPLE_SEATS;
  return {
    holdId: '00000000-0000-4000-8000-0000000000b1',
    eventId: SAMPLE_EVENT.id,
    zoneId: SAMPLE_ZONES[0]!.id,
    event: { slug: SAMPLE_EVENT.slug, title: SAMPLE_EVENT.title },
    seats: [a1!, a2!].map(({ id, rowLabel, number }) => ({ id, rowLabel, number })),
    zone: { name: 'VIP', priceSatang: 650_000 },
    totalSatang: 1_300_000,
    expiresAt: new Date(now + msLeft).toISOString(),
    serverNow: new Date(now).toISOString(),
  };
}
