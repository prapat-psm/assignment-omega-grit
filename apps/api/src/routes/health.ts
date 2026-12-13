import { sql } from 'drizzle-orm';
import { Hono } from 'hono';
import type { DrizzleDb } from '../db/client';
import { appVersion } from '../version';

/** Liveness + DB check for Railway and the demo: which version runs, and can it reach Postgres. */
export function healthRoutes(db: DrizzleDb) {
  return new Hono().get('/health', async (c) => {
    try {
      await db.execute(sql`select 1`);
      return c.json({ status: 'ok', version: appVersion });
    } catch (err) {
      console.error('[api] health check: database unreachable', err);
      return c.json({ status: 'degraded', version: appVersion }, 503);
    }
  });
}
