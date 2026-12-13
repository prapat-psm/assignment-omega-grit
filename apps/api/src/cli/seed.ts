/* CLI: pnpm --filter @omega/api db:seed (wipes every table, so it is guarded) */
import { createDb } from '../db/client';
import { assertSeedAllowed, seed } from '../db/seed';
import { loadDbEnv } from '../env';

// Validate env first so a missing DATABASE_URL is reported as such, then guard.
const { DATABASE_URL } = loadDbEnv();
try {
  assertSeedAllowed({ ...process.env, DATABASE_URL });
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}
const { db, sql } = createDb(DATABASE_URL, { max: 1 });
await seed(db);
console.log('seeded 3 events');
await sql.end();
