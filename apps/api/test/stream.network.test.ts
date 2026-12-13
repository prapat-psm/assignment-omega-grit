import { serve, type ServerType } from '@hono/node-server';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import type { DrizzleDb } from '../src/db/client';
import { createPgNotifier } from '../src/realtime/notifier';
import { closeTestDb, getTestDb, resetDb, vipSeats } from './helpers';

/*
 * The other stream tests call app.request(): no socket, no Node HTTP server. Two real bugs
 * lived exactly in that gap (headers held until the first 15 s ping; a proxy gzipping the
 * stream). This file listens on a real port and reads the stream over the network, the way
 * the browser and the Next.js /api proxy do.
 */
let db: DrizzleDb;
let server: ServerType;
let baseUrl: string;

beforeAll(async () => {
  const t = await getTestDb();
  db = t.db;
  const app = createApp({
    db,
    sql: t.sql,
    adminToken: 'test-admin-token-0123',
    notifier: createPgNotifier(t.sql),
  });
  await new Promise<void>((resolve) => {
    server = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' }, () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  // Open streams keep close() waiting: drop them first.
  if ('closeAllConnections' in server) server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await closeTestDb();
});
beforeEach(() => resetDb(db));

/**
 * fetch() that fails when the response headers take longer than `ms` (the server holds them).
 * Only the wait for headers is timed: the body is read with its own limit in readUntil().
 */
async function fetchWithin(ms: number, url: string, init: RequestInit = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    throw new Error(`no response headers within ${ms} ms`, { cause: err });
  } finally {
    clearTimeout(timer);
  }
}

/** Read chunks until `match` is in the text read so far, or fail after `ms`. */
async function readUntil(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  match: string,
  ms: number,
) {
  const decoder = new TextDecoder();
  let text = '';
  const timer = setTimeout(() => void reader.cancel(), ms);
  try {
    while (!text.includes(match)) {
      const { value, done } = await reader.read();
      if (done)
        throw new Error(`"${match}" not received within ${ms} ms (got: ${JSON.stringify(text)})`);
      text += decoder.decode(value, { stream: true });
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

describe('GET /events/:slug/stream over a real socket', () => {
  it('sends headers within 1 s, uncompressed, starting with ": connected"', async () => {
    const { event } = await vipSeats(db);
    const res = await fetchWithin(1_000, `${baseUrl}/events/${event.slug}/stream`, {
      headers: { 'accept-encoding': 'gzip, deflate, br' },
    });
    try {
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/event-stream');
      expect(res.headers.get('content-encoding')).toBeNull();
      expect(res.headers.get('cache-control')).toContain('no-transform');

      const reader = res.body!.getReader();
      const first = await readUntil(reader, '\n\n', 1_000);
      expect(first.startsWith(': connected')).toBe(true);
      await reader.cancel();
    } finally {
      await res.body?.cancel().catch(() => undefined);
    }
  });

  it('delivers a seat event within 1 s of POST /holds', async () => {
    const { event, vip, free } = await vipSeats(db);
    const res = await fetchWithin(1_000, `${baseUrl}/events/${event.slug}/stream`, {
      headers: { 'accept-encoding': 'gzip' },
    });
    const reader = res.body!.getReader();
    try {
      await readUntil(reader, ': connected', 1_000);

      const hold = await fetch(`${baseUrl}/holds`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ eventId: event.id, zoneId: vip.id, seatIds: [free[0]!.id] }),
      });
      expect(hold.status).toBe(201);

      const text = await readUntil(reader, 'event: seat', 1_000);
      expect(text).toContain(free[0]!.id);
    } finally {
      await reader.cancel();
    }
  });
});
