import type { SeatChangeEvent } from '@omega/shared';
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
 * After a demo reset it sends one `reset` event and ends the stream: the event id this stream
 * listens to no longer exists, so the browser reconnects (EventSource does it by itself) and
 * subscribes again under the new id.
 */
export function streamRoutes(db: DrizzleDb, notifier: Notifier, pingEveryMs = PING_EVERY_MS) {
  return new Hono().get('/events/:slug/stream', async (c) => {
    const eventId = await findEventIdBySlug(db, c.req.param('slug'));
    if (!eventId) throw new ApiError(404, 'NOT_FOUND', 'Event not found');

    // Subscribe before opening the stream: if realtime is down the client gets an error
    // (and falls back to polling) instead of a stream that stays silent forever.
    // streamSSE runs its callback synchronously up to the first await, so `send` is set
    // before any NOTIFY (always a later tick) can reach this listener.
    let send: ((change: SeatChangeEvent) => void) | undefined;
    let reset: (() => void) | undefined;
    const unsubscribe = await notifier.subscribe(
      eventId,
      (change) => send?.(change),
      () => reset?.(),
    );
    // The client may leave while LISTEN is still being set up, before onAbort below exists:
    // release the listener on that path too (unsubscribe is safe to call twice).
    const signal = c.req.raw.signal;
    if (signal.aborted) {
      unsubscribe();
      return c.body(null, 204);
    }
    signal.addEventListener('abort', unsubscribe, { once: true });

    // streamSSE sets Content-Type and Cache-Control: no-cache; this stops nginx buffering.
    c.header('X-Accel-Buffering', 'no');
    const res = streamSSE(c, async (stream) => {
      // Node sends the headers only with the first chunk: write one now, or the browser's
      // EventSource stays "connecting" (and the page says "polling") until the first ping.
      void stream.write(': connected\n\n');
      // stream.write() swallows write errors itself (hono utils/stream), so no rejection to catch.
      send = (change) => void stream.writeSSE({ event: 'seat', data: JSON.stringify(change) });
      const ping = setInterval(() => void stream.write(': ping\n\n'), pingEveryMs);
      // Keep the response open until the client goes away or the data is reset, then clean up.
      await new Promise<void>((resolve) => {
        stream.onAbort(resolve);
        reset = () => void stream.writeSSE({ event: 'reset', data: '{}' }).then(resolve);
      });
      clearInterval(ping);
      unsubscribe();
    });
    // no-transform: the web app's /api proxy (Next.js) gzips responses, and gzip holds events
    // in its buffer until it fills, so the browser would get nothing in realtime.
    res.headers.set('Cache-Control', 'no-cache, no-transform');
    return res;
  });
}
