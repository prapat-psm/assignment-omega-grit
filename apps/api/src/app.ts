import type { SeatChangeEvent } from '@omega/shared';
import { Hono } from 'hono';
import type postgres from 'postgres';
import type { DrizzleDb } from './db/client';
import { errorHandler, notFoundHandler } from './lib/errors';
import { eventRoutes } from './routes/events';
import { healthRoutes } from './routes/health';

/** Realtime seat updates. Task 6 implements it with LISTEN/NOTIFY; until then pass a no-op. */
export interface Notifier {
  notify(change: SeatChangeEvent): Promise<void>;
  subscribe(eventId: string, listener: (change: SeatChangeEvent) => void): () => void;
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
  app.onError(errorHandler);
  app.notFound(notFoundHandler);
  return app;
}
