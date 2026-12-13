import { ApiErrorBody, SeatChangeEvent } from '@omega/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, type AppDeps } from '../src/app';
import type { DrizzleDb } from '../src/db/client';
import { errorHandler } from '../src/lib/errors';
import { createPgNotifier } from '../src/realtime/notifier';
import { streamRoutes } from '../src/routes/stream';
import { closeTestDb, getTestDb, resetDb, vipSeats } from './helpers';

let db: DrizzleDb;
let deps: AppDeps;
const app = () => createApp(deps);

beforeAll(async () => {
  const t = await getTestDb();
  db = t.db;
  deps = {
    db,
    sql: t.sql,
    adminToken: 'test-admin-token-0123',
    notifier: createPgNotifier(t.sql),
  };
});
afterAll(closeTestDb);
beforeEach(() => resetDb(db));

/** Read SSE frames until one named `seat` arrives, or fail after `ms`. */
async function nextSeatEvent(body: ReadableStream<Uint8Array>, ms = 2_000) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const timeout = setTimeout(() => void reader.cancel(), ms);
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error(`no seat event within ${ms} ms`);
      buffer += decoder.decode(value, { stream: true });
      const frame = buffer.split('\n\n').find((f) => f.startsWith('event: seat'));
      if (frame) {
        const data = frame
          .split('\n')
          .find((l) => l.startsWith('data: '))!
          .slice(6);
        return SeatChangeEvent.parse(JSON.parse(data));
      }
    }
  } finally {
    clearTimeout(timeout);
    await reader.cancel();
  }
}

describe('GET /events/:slug/stream', () => {
  it('pushes a seat event when someone holds seats of that event', async () => {
    const { event, vip, free } = await vipSeats(db);
    const seatIds = [free[0]!.id, free[1]!.id];

    const res = await app().request(`/events/${event.slug}/stream`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    expect(res.headers.get('cache-control')).toBe('no-cache, no-transform');
    expect(res.headers.get('x-accel-buffering')).toBe('no');

    const received = nextSeatEvent(res.body!);
    const hold = await app().request('/holds', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ eventId: event.id, zoneId: vip.id, seatIds }),
    });
    expect(hold.status).toBe(201);

    const change = await received;
    expect(change.eventId).toBe(event.id);
    expect(change.status).toBe('held');
    expect([...change.seatIds].sort()).toEqual([...seatIds].sort());
  });

  it('returns 404 for an unknown event', async () => {
    const res = await app().request('/events/no-such-event/stream');
    expect(res.status).toBe(404);
    expect(ApiErrorBody.parse(await res.json()).error.code).toBe('NOT_FOUND');
  });
});

describe('stream without realtime', () => {
  it('answers 500 instead of opening a stream that never sends anything', async () => {
    const { event } = await vipSeats(db);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const notifier = {
      notify: async () => {},
      notifyReset: async () => {},
      subscribe: () => Promise.reject(new Error('LISTEN connection lost')),
    };

    const res = await streamRoutes(db, notifier)
      .onError(errorHandler)
      .request(`/events/${event.slug}/stream`);

    expect(res.status).toBe(500);
    expect(ApiErrorBody.parse(await res.json()).error.code).toBe('INTERNAL');
    vi.restoreAllMocks();
  });
});

describe('stream keep-alive', () => {
  it('sends a `: ping` comment and unsubscribes when the client leaves', async () => {
    const { event } = await vipSeats(db);
    const unsubscribe = vi.fn();
    const notifier = {
      notify: async () => {},
      notifyReset: async () => {},
      subscribe: vi.fn(async () => unsubscribe),
    };
    const routes = streamRoutes(db, notifier, 20);

    const res = await routes.request(`/events/${event.slug}/stream`);
    const reader = res.body!.getReader();
    let text = '';
    while (!text.includes(': ping')) {
      text += new TextDecoder().decode((await reader.read()).value);
    }
    await reader.cancel();
    await new Promise((r) => setTimeout(r, 20));

    expect(notifier.subscribe).toHaveBeenCalledWith(
      event.id,
      expect.any(Function),
      expect.any(Function),
    );
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
});

describe('stream open', () => {
  it('writes a first comment right away, so proxies and the browser see the stream open', async () => {
    const { event } = await vipSeats(db);
    const notifier = {
      notify: async () => {},
      notifyReset: async () => {},
      subscribe: async () => () => {},
    };
    // Default 15 s ping: without a first write, Node holds the headers (and EventSource `open`)
    // until the first ping, so the page shows "polling" for 15 s.
    const res = await streamRoutes(db, notifier).request(`/events/${event.slug}/stream`);
    const reader = res.body!.getReader();
    const first = await Promise.race([
      reader.read().then((r) => new TextDecoder().decode(r.value)),
      new Promise<string>((r) => setTimeout(() => r('nothing within 500 ms'), 500)),
    ]);
    await reader.cancel();
    expect(first).toBe(': connected\n\n');
  });
});

describe('stream closed while subscribing', () => {
  it('unsubscribes when the client leaves before the stream opens', async () => {
    const { event } = await vipSeats(db);
    const unsubscribe = vi.fn();
    const abort = new AbortController();
    const notifier = {
      notify: async () => {},
      notifyReset: async () => {},
      // The phone drops the connection while LISTEN is still being set up.
      subscribe: vi.fn(async () => {
        abort.abort();
        return unsubscribe;
      }),
    };

    await streamRoutes(db, notifier).request(`/events/${event.slug}/stream`, {
      signal: abort.signal,
    });

    expect(unsubscribe).toHaveBeenCalled();
  });
});

describe('stream after a demo reset', () => {
  it('sends a `reset` event and ends, so the browser reconnects under the new event id', async () => {
    const { event } = await vipSeats(db);
    const unsubscribe = vi.fn();
    let onReset: (() => void) | undefined;
    const notifier = {
      notify: async () => {},
      notifyReset: async () => {},
      subscribe: vi.fn(async (_id: string, _listener: unknown, reset?: () => void) => {
        onReset = reset;
        return unsubscribe;
      }),
    };

    const res = await streamRoutes(db, notifier).request(`/events/${event.slug}/stream`);
    const reader = res.body!.getReader();
    onReset!();
    let text = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      text += new TextDecoder().decode(value);
    }

    expect(text).toContain('event: reset');
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
});
