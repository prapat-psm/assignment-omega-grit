import { sql } from 'drizzle-orm';
import { pathToFileURL } from 'node:url';
import type { DrizzleDb } from './client';
import { bookings, bookingSeats, events, seats, zones } from './schema';

/** Fictional artists only (plan: Global Constraints). */
const EVENTS = [
  {
    slug: 'neon-tide-live-2027',
    title: 'NEON TIDE Live in Bangkok 2027',
    artist: 'Neon Tide',
    venue: 'Impact Arena, Muang Thong Thani',
    startsAt: '2027-01-16T19:00:00+07:00',
    description: 'คอนเสิร์ตเต็มรูปแบบครั้งแรกในไทยของวงซินธ์ป็อป Neon Tide',
  },
  {
    slug: 'lumen-and-the-paper-moons',
    title: 'Lumen & The Paper Moons: Midnight Tour',
    artist: 'Lumen & The Paper Moons',
    venue: 'Thunder Dome, Bangkok',
    startsAt: '2027-02-06T20:00:00+07:00',
    description: 'อินดี้โฟล์กสุดอบอุ่นกับเพลงจากอัลบั้มใหม่ Midnight Letters',
  },
  {
    slug: 'kraisorn-orchestra-night',
    title: 'Kraisorn Orchestra Night',
    artist: 'Kraisorn Orchestra',
    venue: 'Siam Pavalai Royal Grand Theatre',
    startsAt: '2027-03-13T19:30:00+07:00',
    description: 'ค่ำคืนออร์เคสตราบรรเลงเพลงประกอบภาพยนตร์ที่ทุกคนคุ้นเคย',
  },
] as const;

/** VIP rows A–D × 10, GOLD rows E–J × 12, SILVER rows K–R × 14. */
const ZONES = [
  { name: 'VIP', priceSatang: 650_000, color: '#E11D63', rows: 'ABCD', perRow: 10 },
  { name: 'GOLD', priceSatang: 450_000, color: '#F59E0B', rows: 'EFGHIJ', perRow: 12 },
  { name: 'SILVER', priceSatang: 250_000, color: '#94A3B8', rows: 'KLMNOPQR', perRow: 14 },
] as const;

/** Deterministic ~10% "already sold" pattern, so re-seeding gives the same result. */
function isPreBooked(eventIdx: number, rowIdx: number, number: number): boolean {
  return (rowIdx * 3 + number + eventIdx) % 10 === 0;
}

/** Wipe all tables, then insert 3 demo events with ~10% of seats already booked. */
export async function seed(db: DrizzleDb): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(
      sql`truncate table booking_seats, seat_holds, bookings, seats, zones, events cascade`,
    );

    for (const [eventIdx, e] of EVENTS.entries()) {
      const [event] = await tx
        .insert(events)
        .values({ ...e, startsAt: new Date(e.startsAt), posterUrl: `/posters/${e.slug}.svg` })
        .returning({ id: events.id });
      if (!event) throw new Error(`failed to insert event ${e.slug}`);

      const zoneRows = await tx
        .insert(zones)
        .values(
          ZONES.map((z, sortOrder) => ({
            eventId: event.id,
            name: z.name,
            priceSatang: z.priceSatang,
            color: z.color,
            sortOrder,
          })),
        )
        .returning({ id: zones.id, name: zones.name, priceSatang: zones.priceSatang });

      // Match by name: SQL doesn't promise RETURNING rows come back in insert order.
      const zoneIdByName = new Map(zoneRows.map((z) => [z.name, z.id]));
      const zoneId = (name: string) => {
        const found = zoneIdByName.get(name);
        if (!found) throw new Error(`zone ${name} was not inserted`);
        return found;
      };

      const seatValues = ZONES.flatMap((z) =>
        [...z.rows].flatMap((rowLabel) =>
          Array.from({ length: z.perRow }, (_, i) => ({
            eventId: event.id,
            zoneId: zoneId(z.name),
            rowLabel,
            number: i + 1,
          })),
        ),
      );
      const seatRows = await tx.insert(seats).values(seatValues).returning({
        id: seats.id,
        zoneId: seats.zoneId,
        rowLabel: seats.rowLabel,
        number: seats.number,
      });

      // One booking per row: every booking stays inside one zone.
      const rowLabels = ZONES.flatMap((z) => [...z.rows]);
      let bookingNo = 0;
      for (const [rowIdx, rowLabel] of rowLabels.entries()) {
        const picked = seatRows.filter(
          (s) => s.rowLabel === rowLabel && isPreBooked(eventIdx, rowIdx, s.number),
        );
        if (picked.length === 0) continue;
        const zone = zoneRows.find((z) => z.id === picked[0]!.zoneId)!;
        bookingNo += 1;

        const [booking] = await tx
          .insert(bookings)
          .values({
            code: `SEED-${eventIdx + 1}${String(bookingNo).padStart(3, '0')}`,
            eventId: event.id,
            holdId: crypto.randomUUID(),
            customerName: `Demo Guest ${bookingNo}`,
            email: `guest${bookingNo}@example.com`,
            phone: '0800000000',
            totalSatang: zone.priceSatang * picked.length,
            paymentMethod: 'promptpay',
          })
          .returning({ id: bookings.id });

        await tx
          .insert(bookingSeats)
          .values(picked.map((s) => ({ bookingId: booking!.id, seatId: s.id, eventId: event.id })));
      }
    }
  });
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', 'postgres']);

function isLocalDatabase(url: string | undefined): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(url ?? '').hostname);
  } catch {
    return false;
  }
}

/**
 * The db:seed CLI wipes every table, so it is fail-closed: it only runs on a local
 * database (localhost / docker compose `postgres`) outside production, unless
 * ALLOW_SEED=true. A forgotten NODE_ENV can't delete real bookings.
 * `seed()` itself has no guard: tests and the admin demo reset (Task 6) call it on purpose.
 */
export function assertSeedAllowed(env: Record<string, string | undefined>): void {
  if (env.ALLOW_SEED === 'true') return;
  if (env.NODE_ENV === 'production' || !isLocalDatabase(env.DATABASE_URL)) {
    throw new Error(
      'Refusing to truncate a non-local or production database. Set ALLOW_SEED=true to override.',
    );
  }
}

/* CLI: pnpm --filter @omega/api db:seed */
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { loadDbEnv } = await import('../env');
  const { createDb } = await import('./client');
  // Validate env first so a missing DATABASE_URL is reported as such, then guard.
  const { DATABASE_URL } = loadDbEnv();
  try {
    assertSeedAllowed({ ...process.env, DATABASE_URL });
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }
  const { db, sql: pool } = createDb(DATABASE_URL, { max: 1 });
  await seed(db);
  console.log('seeded 3 events');
  await pool.end();
}
