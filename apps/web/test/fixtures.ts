import type { EventDetail, Seat, SeatStatus, ZoneWithAvailability } from '@omega/shared';

export const zone = (over: Partial<ZoneWithAvailability> = {}): ZoneWithAvailability => ({
  id: '00000000-0000-4000-8000-000000000001',
  name: 'VIP',
  priceSatang: 650_000,
  color: 'rgb(225 29 99)',
  sortOrder: 0,
  totalSeats: 40,
  availableSeats: 28,
  ...over,
});

export const ZONES: ZoneWithAvailability[] = [
  zone(),
  zone({
    id: '00000000-0000-4000-8000-000000000002',
    name: 'GOLD',
    priceSatang: 450_000,
    sortOrder: 1,
    totalSeats: 72,
    availableSeats: 3,
  }),
  zone({
    id: '00000000-0000-4000-8000-000000000003',
    name: 'SILVER',
    priceSatang: 250_000,
    sortOrder: 2,
    totalSeats: 112,
    availableSeats: 0,
  }),
];

export const EVENT: EventDetail = {
  id: '00000000-0000-4000-8000-0000000000e1',
  slug: 'neon-tide-live-2027',
  title: 'NEON TIDE Live in Bangkok 2027',
  artist: 'Neon Tide',
  venue: 'Impact Arena, Muang Thong Thani',
  startsAt: '2027-01-16T19:00:00+07:00',
  posterUrl: '/posters/neon-tide-live-2027.svg',
  minPriceSatang: 250_000,
  description: 'คอนเสิร์ตเต็มรูปแบบครั้งแรกในไทย',
  zones: ZONES,
};

/** Two rows of seats; A3 is booked, B1 is held by someone else. */
export const SEATS: Seat[] = [
  ['A', 1, 'available'],
  ['A', 2, 'available'],
  ['A', 3, 'booked'],
  ['A', 4, 'available'],
  ['B', 1, 'held'],
  ['B', 2, 'available'],
].map(([rowLabel, number, status], i) => ({
  id: `00000000-0000-4000-8000-00000000a${String(i + 1).padStart(3, '0')}`,
  rowLabel: rowLabel as string,
  number: number as number,
  status: status as SeatStatus,
}));
