import type { SeatChangeEvent } from '@omega/shared';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Notifier } from '../src/app';
import type { createDb } from '../src/db/client';
import { createPgNotifier, SEAT_CHANNEL } from '../src/realtime/notifier';
import { closeTestDb, getTestDb } from './helpers';

let sql: ReturnType<typeof createDb>['sql'];
let notifier: Notifier;

beforeAll(async () => {
  sql = (await getTestDb()).sql;
  notifier = createPgNotifier(sql);
});
afterAll(closeTestDb);
afterEach(() => vi.restoreAllMocks());

const change = (eventId: string): SeatChangeEvent => ({
  eventId,
  seatIds: [crypto.randomUUID()],
  status: 'held',
});

/** Collect what a subscriber receives; wait a moment for NOTIFY to travel through Postgres. */
function collect(eventId: string) {
  const got: SeatChangeEvent[] = [];
  const stop = notifier.subscribe(eventId, (e) => got.push(e));
  return { got, stop };
}
const settle = () => new Promise((r) => setTimeout(r, 200));

describe('createPgNotifier', () => {
  it('delivers a change only to subscribers of that event, until they unsubscribe', async () => {
    const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
    const forA = collect(a);
    const forB = collect(b);
    await settle(); // LISTEN is set up on the first subscribe

    const first = change(a);
    await notifier.notify(first);
    await settle();
    forA.stop();
    await notifier.notify(change(a));
    await settle();

    expect(forA.got).toEqual([first]);
    expect(forB.got).toEqual([]);
    forB.stop();
  });

  it('ignores and logs a payload that is not a seat change', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const eventId = crypto.randomUUID();
    const sub = collect(eventId);
    await settle();

    await sql.notify(SEAT_CHANNEL, '{not json');
    await sql.notify(SEAT_CHANNEL, JSON.stringify({ eventId }));
    await settle();

    expect(sub.got).toEqual([]);
    expect(log).toHaveBeenCalledTimes(2);
    sub.stop();
  });

  it('logs a failed LISTEN and tries again on the next subscribe', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const listen = vi.fn().mockRejectedValueOnce(new Error('connection refused'));
    listen.mockResolvedValue(undefined);
    const broken = createPgNotifier({ listen } as unknown as typeof sql);

    broken.subscribe(crypto.randomUUID(), () => {})();
    await settle();
    broken.subscribe(crypto.randomUUID(), () => {})();

    expect(log).toHaveBeenCalledWith(expect.any(String), expect.any(Error));
    expect(listen).toHaveBeenCalledTimes(2);
  });
});
