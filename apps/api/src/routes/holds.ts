import { CreateHoldRequest } from '@omega/shared';
import { Hono } from 'hono';
import { z } from 'zod';
import type { Notifier } from '../app';
import type { DrizzleDb } from '../db/client';
import { parseInput } from '../lib/errors';
import { notifySafely } from '../lib/notify';
import { createHold, getHold, releaseHold } from '../services/holds';

const HoldId = z.uuid();

export function holdRoutes(db: DrizzleDb, notifier: Notifier) {
  return new Hono()
    .post('/holds', async (c) => {
      // Body that isn't JSON at all: undefined fails the schema ➝ 400 like any other bad input.
      const body: unknown = await c.req.json().catch(() => undefined);
      const hold = await createHold(db, parseInput(CreateHoldRequest, body));
      await notifySafely(notifier, {
        eventId: hold.eventId,
        seatIds: hold.seats.map((s) => s.id),
        status: 'held',
      });
      return c.json(hold, 201);
    })
    .get('/holds/:holdId', async (c) =>
      c.json(await getHold(db, parseInput(HoldId, c.req.param('holdId')))),
    )
    .delete('/holds/:holdId', async (c) => {
      const released = await releaseHold(db, parseInput(HoldId, c.req.param('holdId')));
      if (released) await notifySafely(notifier, { ...released, status: 'available' });
      return c.body(null, 204);
    });
}
