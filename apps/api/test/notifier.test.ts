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
async function collect(eventId: string) {
  const got: SeatChangeEvent[] = [];
  const stop = await notifier.subscribe(eventId, (e) => got.push(e));
  return { got, stop };
}
const settle = () => new Promise((r) => setTimeout(r, 200));

describe('createPgNotifier', () => {
  it('delivers a change only to subscribers of that event, until they unsubscribe', async () => {
    const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
    const forA = await collect(a);
    const forB = await collect(b);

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
    const sub = await collect(eventId);

    await sql.notify(SEAT_CHANNEL, '{not json');
    await sql.notify(SEAT_CHANNEL, JSON.stringify({ eventId }));
    await settle();

    expect(sub.got).toEqual([]);
    expect(log).toHaveBeenCalledTimes(2);
    sub.stop();
  });

  it('resolves subscribe only once LISTEN is ready, so no change is missed', async () => {
    let ready!: () => void;
    const listen = vi.fn(() => new Promise<void>((r) => (ready = r)));
    const slow = createPgNotifier({ listen } as unknown as typeof sql);
    let subscribed = false;

    const pending = slow.subscribe(crypto.randomUUID(), () => {}).then(() => (subscribed = true));
    await settle();
    expect(subscribed).toBe(false);
    ready();
    await pending;

    expect(subscribed).toBe(true);
  });

  it('rejects subscribe when LISTEN fails, and tries again on the next subscribe', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const lost = new Error('connection refused');
    const listen = vi.fn().mockRejectedValueOnce(lost).mockResolvedValue(undefined);
    const broken = createPgNotifier({ listen } as unknown as typeof sql);

    await expect(broken.subscribe(crypto.randomUUID(), () => {})).rejects.toBe(lost);
    const stop = await broken.subscribe(crypto.randomUUID(), () => {});
    stop();

    expect(log).toHaveBeenCalledWith(expect.any(String), lost);
    expect(listen).toHaveBeenCalledTimes(2);
  });

  it('sends a reset to every event, not as a seat change, until unsubscribed', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
    const seen: string[] = [];
    const got: SeatChangeEvent[] = [];
    const stopA = await notifier.subscribe(
      a,
      (e) => got.push(e),
      () => seen.push(a),
    );
    const stopB = await notifier.subscribe(
      b,
      (e) => got.push(e),
      () => seen.push(b),
    );

    await notifier.notifyReset();
    await settle();
    stopA();
    await notifier.notifyReset();
    await settle();

    expect(seen).toEqual([a, b, b]);
    expect(got).toEqual([]);
    expect(log).not.toHaveBeenCalled();
    stopB();
  });
});
