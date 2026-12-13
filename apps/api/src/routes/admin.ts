import { Hono } from 'hono';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Notifier } from '../app';
import type { DrizzleDb } from '../db/client';
import { seed } from '../db/seed';
import { ApiError } from '../lib/errors';

/** Compare hashes so length and content both leak no timing. */
function sameToken(given: string, expected: string): boolean {
  const digest = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/**
 * Demo reset: wipe every table and load the seed again. Needs header x-admin-token.
 * Open seat streams get a `reset` event so pages reload their seats. Every id is new, so a hold
 * made before the reset ends in 410 at confirm. Not rate limited: the long token is the guard,
 * and the endpoint only resets demo data.
 */
export function adminRoutes(db: DrizzleDb, adminToken: string, notifier: Notifier) {
  return new Hono().post('/admin/reset', async (c) => {
    if (!sameToken(c.req.header('x-admin-token') ?? '', adminToken)) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Missing or wrong admin token');
    }
    await seed(db);
    // The reset is done; a realtime failure must not turn it into a 500 (pages still poll).
    await notifier.notifyReset().catch((err: unknown) => {
      console.error('[api] reset notify failed', err);
    });
    return c.json({ ok: true });
  });
}
