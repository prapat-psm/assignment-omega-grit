import { afterEach, describe, expect, it, vi } from 'vitest';
import { notifySafely } from '../src/lib/notify';

const change = {
  eventId: crypto.randomUUID(),
  seatIds: [crypto.randomUUID()],
  status: 'held' as const,
};

afterEach(() => vi.restoreAllMocks());

describe('notifySafely', () => {
  it('passes the change to the notifier', async () => {
    const notify = vi.fn(async () => {});
    await notifySafely(
      { notify, notifyReset: async () => {}, subscribe: async () => () => {} },
      change,
    );
    expect(notify).toHaveBeenCalledWith(change);
  });

  it('logs a notifier failure instead of throwing', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const lost = new Error('LISTEN connection lost');
    const notifier = {
      notify: () => Promise.reject(lost),
      notifyReset: async () => {},
      subscribe: async () => () => {},
    };

    await expect(notifySafely(notifier, change)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith(expect.any(String), lost);
  });
});
