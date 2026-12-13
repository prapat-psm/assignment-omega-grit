import type { SeatChangeEvent } from '@omega/shared';
import { Hono } from 'hono';
import type postgres from 'postgres';
import type { DrizzleDb } from './db/client';
import { errorHandler, notFoundHandler } from './lib/errors';
import { adminRoutes } from './routes/admin';
import { bookingRoutes } from './routes/bookings';
import { eventRoutes } from './routes/events';
import { healthRoutes } from './routes/health';
import { holdRoutes } from './routes/holds';
import { streamRoutes } from './routes/stream';

/** Realtime seat updates. Production uses createPgNotifier (Postgres LISTEN/NOTIFY). */
export interface Notifier {
  notify(change: SeatChangeEvent): Promise<void>;
  /** Resolves once changes are flowing (rejects if they can't), with an unsubscribe function. */
  subscribe(eventId: string, listener: (change: SeatChangeEvent) => void): Promise<() => void>;
}

export interface AppDeps {
  db: DrizzleDb;
  sql: postgres.Sql;
  adminToken: string;
  notifier: Notifier;
}

/** Build the API without listening on a port, so tests can call app.request() directly. */
export function createApp(deps: AppDeps) {
  const app = new Hono();
  app.route('/', healthRoutes(deps.db));
  app.route('/', eventRoutes(deps.db));
  app.route('/', holdRoutes(deps.db, deps.notifier));
  app.route('/', bookingRoutes(deps.db, deps.notifier));
  app.route('/', streamRoutes(deps.db, deps.notifier));
  app.route('/', adminRoutes(deps.db, deps.adminToken));
  app.onError(errorHandler);
  app.notFound(notFoundHandler);
  return app;
}
