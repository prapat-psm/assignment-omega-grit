import { ApiErrorBody } from '@omega/shared';
import { count } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, type AppDeps } from '../src/app';
import type { DrizzleDb } from '../src/db/client';
import { bookings } from '../src/db/schema';
import { confirmBooking } from '../src/services/bookings';
import { createHold } from '../src/services/holds';
import { closeTestDb, getTestDb, resetDb, vipSeats } from './helpers';

const ADMIN_TOKEN = 'test-admin-token-0123';
let db: DrizzleDb;
let deps: AppDeps;
const app = () => createApp(deps);
const notifyReset = vi.fn(async () => {});

beforeAll(async () => {
  const t = await getTestDb();
  db = t.db;
  deps = {
    db,
    sql: t.sql,
    adminToken: ADMIN_TOKEN,
    notifier: { notify: async () => {}, notifyReset, subscribe: async () => () => {} },
  };
});
afterAll(closeTestDb);
beforeEach(() => resetDb(db));
afterEach(() => {
  notifyReset.mockReset();
  vi.restoreAllMocks();
});

function reset(headers: Record<string, string> = {}) {
  return app().request('/admin/reset', { method: 'POST', headers });
}

async function bookingCount() {
  const [row] = await db.select({ n: count() }).from(bookings);
  return row!.n;
}

describe('POST /admin/reset', () => {
  it.each([
    ['without x-admin-token', {}],
    ['with a wrong token', { 'x-admin-token': 'wrong-token-but-long-enough' }],
    ['with a token of another length', { 'x-admin-token': 'short' }],
  ])('rejects a request %s with 401 and keeps the data', async (_name, headers) => {
    const before = await bookingCount();

    const res = await reset(headers);

    expect(res.status).toBe(401);
    expect(ApiErrorBody.parse(await res.json()).error.code).toBe('UNAUTHORIZED');
    expect(await bookingCount()).toBe(before);
    expect(notifyReset).not.toHaveBeenCalled();
  });

  it('reseeds with the right token: a booking made before is gone', async () => {
    const seeded = await bookingCount();
    const { event, vip, free } = await vipSeats(db);
    const hold = await createHold(db, {
      eventId: event.id,
      zoneId: vip.id,
      seatIds: [free[0]!.id],
    });
    await confirmBooking(db, {
      holdId: hold.holdId,
      customerName: 'Somchai Jaidee',
      email: 'somchai@example.com',
      phone: '0812345678',
      paymentMethod: 'promptpay',
    });
    expect(await bookingCount()).toBe(seeded + 1);

    const res = await reset({ 'x-admin-token': ADMIN_TOKEN });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(await bookingCount()).toBe(seeded);
  });

  it('tells open seat streams about the reset', async () => {
    const res = await reset({ 'x-admin-token': ADMIN_TOKEN });

    expect(res.status).toBe(200);
    expect(notifyReset).toHaveBeenCalledOnce();
  });

  it('still answers 200 when the reset notify fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    notifyReset.mockRejectedValueOnce(new Error('LISTEN connection lost'));

    const res = await reset({ 'x-admin-token': ADMIN_TOKEN });

    expect(res.status).toBe(200);
    expect(log).toHaveBeenCalledWith('[api] reset notify failed', expect.any(Error));
  });
});
