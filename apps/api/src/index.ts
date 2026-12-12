import { serve } from '@hono/node-server';
import { createApp } from './app';
import { createDb } from './db/client';
import { runMigrations } from './db/migrate';
import { loadEnv } from './env';
import { notifySafely } from './lib/notify';
import { sweepExpiredHolds } from './services/holds';
import { appVersion } from './version';

/* Process entry: validate env, migrate, then listen. Kept thin; logic lives in createApp(). */
const env = loadEnv();
const { db, sql } = createDb(env.DATABASE_URL);
await runMigrations(db);

// Replaced by the LISTEN/NOTIFY notifier in Task 6.
const notifier = { notify: async () => {}, subscribe: () => () => {} };
const app = createApp({ db, sql, adminToken: env.ADMIN_TOKEN, notifier });

// Expired holds already read as available; this only cleans rows up and tells realtime clients.
const SWEEP_EVERY_MS = 30_000;
const sweeper = setInterval(() => {
  sweepExpiredHolds(db)
    .then((released) =>
      Promise.all(released.map((r) => notifySafely(notifier, { ...r, status: 'available' }))),
    )
    .catch((err: unknown) => console.error('[api] hold sweep failed', err));
}, SWEEP_EVERY_MS);

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`[api] v${appVersion} listening on :${info.port}`);
});

function shutdown() {
  clearInterval(sweeper);
  // Long-lived connections (SSE in Task 6) can keep close() waiting; exit anyway after 10 s.
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(() => void sql.end().then(() => process.exit(0)));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
