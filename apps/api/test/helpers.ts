import { asc, eq } from 'drizzle-orm';
import { createDb, type DrizzleDb } from '../src/db/client';
import { runMigrations } from '../src/db/migrate';
import { bookingSeats, events, seats, zones } from '../src/db/schema';
import { seed } from '../src/db/seed';

let testDb: ReturnType<typeof createDb> | undefined;
let migrated: Promise<void> | undefined;

/** Same default as .env.example, so `docker compose up -d postgres && pnpm test` just works. */
const DEFAULT_TEST_URL = 'postgres://booking:booking@localhost:5432/booking_test';

/** resetDb() truncates every table: refuse anything that isn't a *_test database. */
export function assertTestDatabase(url: string): void {
  const name = new URL(url).pathname.replace(/^\//, '');
  if (!name.endsWith('_test')) {
    throw new Error(
      `Refusing to run tests on non-test database "${name}" (name must end with _test)`,
    );
  }
}

/** One connection pool per test file, migrated once. Uses DATABASE_URL_TEST, never DATABASE_URL. */
export async function getTestDb(): Promise<ReturnType<typeof createDb>> {
  const url = process.env.DATABASE_URL_TEST ?? DEFAULT_TEST_URL;
  assertTestDatabase(url);
  testDb ??= createDb(url, { max: 5 });
  migrated ??= runMigrations(testDb.db);
  await migrated;
  return testDb;
}

/** Wipe every table and load the demo data again. */
export async function resetDb(db: DrizzleDb): Promise<void> {
  await seed(db);
}

/** First event (by start time) with its zones (VIP first) and all its seats. */
export async function firstEvent(db: DrizzleDb) {
  const [event] = await db.select().from(events).orderBy(asc(events.startsAt)).limit(1);
  if (!event) throw new Error('No events: call resetDb() first');
  const eventZones = await db
    .select()
    .from(zones)
    .where(eq(zones.eventId, event.id))
    .orderBy(asc(zones.sortOrder));
  const eventSeats = await db
    .select()
    .from(seats)
    .where(eq(seats.eventId, event.id))
    .orderBy(asc(seats.rowLabel), asc(seats.number));
  return { event, zones: eventZones, seats: eventSeats };
}

/** VIP (first zone) of the first event, split into free and seed-booked seats, plus one GOLD seat. */
export async function vipSeats(db: DrizzleDb) {
  const { event, zones: eventZones, seats: eventSeats } = await firstEvent(db);
  const vip = eventZones[0]!;
  const booked = new Set((await db.select().from(bookingSeats)).map((r) => r.seatId));
  const inVip = eventSeats.filter((s) => s.zoneId === vip.id);
  return {
    event,
    vip,
    goldSeat: eventSeats.find((s) => s.zoneId === eventZones[1]!.id)!,
    free: inVip.filter((s) => !booked.has(s.id)),
    booked: inVip.filter((s) => booked.has(s.id)),
  };
}

export const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000);

export async function closeTestDb(): Promise<void> {
  await testDb?.sql.end();
  testDb = undefined;
  migrated = undefined;
}
