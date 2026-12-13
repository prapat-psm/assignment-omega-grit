import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import type { Notifier } from '../app';
import type { DrizzleDb } from '../db/client';
import { ApiError } from '../lib/errors';
import { findEventIdBySlug } from '../services/events';

export const PING_EVERY_MS = 15_000;

/**
 * Server-Sent Events: one `seat` event per seat change of this event.
 * The `: ping` comment keeps proxies from closing an idle connection.
 */
export function streamRoutes(db: DrizzleDb, notifier: Notifier, pingEveryMs = PING_EVERY_MS) {
  return new Hono().get('/events/:slug/stream', async (c) => {
    const eventId = await findEventIdBySlug(db, c.req.param('slug'));
    if (!eventId) throw new ApiError(404, 'NOT_FOUND', 'Event not found');

    // streamSSE sets Content-Type and Cache-Control: no-cache; this stops nginx buffering.
    c.header('X-Accel-Buffering', 'no');
    return streamSSE(c, async (stream) => {
      const unsubscribe = notifier.subscribe(eventId, (change) => {
        void stream.writeSSE({ event: 'seat', data: JSON.stringify(change) });
      });
      const ping = setInterval(() => void stream.write(': ping\n\n'), pingEveryMs);
      // Keep the response open until the client goes away, then clean up.
      await new Promise<void>((resolve) => stream.onAbort(resolve));
      clearInterval(ping);
      unsubscribe();
    });
  });
}
