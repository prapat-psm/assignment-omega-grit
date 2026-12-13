import { serve } from '@hono/node-server';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';
import { createDb } from './db/client';
import { runMigrations } from './db/migrate';
import { events } from './db/schema';
import { seed } from './db/seed';
import { loadEnv } from './env';
import { createPgNotifier } from './realtime/notifier';
import { startHoldSweeper } from './services/hold-sweeper';
import { appVersion } from './version';

/* Process entry: validate env, migrate, seed an empty db, then listen. Logic lives in createApp(). */
const env = loadEnv();
const { db, sql } = createDb(env.DATABASE_URL);
// Same depth in src/ (tsx) and dist/ (bundled build), so this finds apps/api/drizzle in both.
await runMigrations(db, fileURLToPath(new URL('../drizzle', import.meta.url)));

// First boot (fresh container / database): load the demo data. Never touches a db with events.
if ((await db.select({ id: events.id }).from(events).limit(1)).length === 0) {
  await seed(db);
  console.log('[api] empty database: seeded demo events');
}

const notifier = createPgNotifier(sql);
const app = createApp({ db, sql, adminToken: env.ADMIN_TOKEN, notifier });

const stopSweeper = startHoldSweeper(db, notifier);

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`[api] v${appVersion} listening on :${info.port}`);
});

function shutdown() {
  stopSweeper();
  // Open SSE streams can keep close() waiting; exit anyway after 10 s.
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(() => void sql.end().then(() => process.exit(0)));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
