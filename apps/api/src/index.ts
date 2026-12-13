import { serve } from '@hono/node-server';
import { createApp } from './app';
import { createDb } from './db/client';
import { runMigrations } from './db/migrate';
import { loadEnv } from './env';
import { startHoldSweeper } from './services/hold-sweeper';
import { appVersion } from './version';

/* Process entry: validate env, migrate, then listen. Kept thin; logic lives in createApp(). */
const env = loadEnv();
const { db, sql } = createDb(env.DATABASE_URL);
await runMigrations(db);

// Replaced by the LISTEN/NOTIFY notifier in Task 6.
const notifier = { notify: async () => {}, subscribe: () => () => {} };
const app = createApp({ db, sql, adminToken: env.ADMIN_TOKEN, notifier });

const stopSweeper = startHoldSweeper(db, notifier);

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`[api] v${appVersion} listening on :${info.port}`);
});

function shutdown() {
  stopSweeper();
  // Long-lived connections (SSE in Task 6) can keep close() waiting; exit anyway after 10 s.
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(() => void sql.end().then(() => process.exit(0)));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
