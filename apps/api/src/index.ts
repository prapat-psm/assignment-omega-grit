import { serve } from '@hono/node-server';
import { createApp } from './app';
import { createDb } from './db/client';
import { runMigrations } from './db/migrate';
import { loadEnv } from './env';
import { appVersion } from './version';

/* Process entry: validate env, migrate, then listen. Kept thin; logic lives in createApp(). */
const env = loadEnv();
const { db, sql } = createDb(env.DATABASE_URL);
await runMigrations(db);

const app = createApp({
  db,
  sql,
  adminToken: env.ADMIN_TOKEN,
  // Replaced by the LISTEN/NOTIFY notifier in Task 6.
  notifier: { notify: async () => {}, subscribe: () => () => {} },
});

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`[api] v${appVersion} listening on :${info.port}`);
});

function shutdown() {
  // Long-lived connections (SSE in Task 6) can keep close() waiting; exit anyway after 10 s.
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(() => void sql.end().then(() => process.exit(0)));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
