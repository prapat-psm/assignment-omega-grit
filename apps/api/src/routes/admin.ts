import { Hono } from 'hono';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { DrizzleDb } from '../db/client';
import { seed } from '../db/seed';
import { ApiError } from '../lib/errors';

/** Compare hashes so length and content both leak no timing. */
function sameToken(given: string, expected: string): boolean {
  const digest = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/** Demo reset: wipe every table and load the seed again. Needs header x-admin-token. */
export function adminRoutes(db: DrizzleDb, adminToken: string) {
  return new Hono().post('/admin/reset', async (c) => {
    if (!sameToken(c.req.header('x-admin-token') ?? '', adminToken)) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Missing or wrong admin token');
    }
    await seed(db);
    return c.json({ ok: true });
  });
}
