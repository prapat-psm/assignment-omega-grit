import { Hono } from 'hono';
import { z } from 'zod';
import type { DrizzleDb } from '../db/client';
import { ApiError, parseInput } from '../lib/errors';
import { findZoneInEvent, getEventDetail, listEvents } from '../services/events';
import { getSeatsForZone } from '../services/seats';

// Checked before touching the DB: a non-uuid would make Postgres throw 22P02 (a 500).
const ZoneId = z.uuid();

export function eventRoutes(db: DrizzleDb) {
  return new Hono()
    .get('/events', async (c) => c.json(await listEvents(db)))
    .get('/events/:slug', async (c) => {
      const detail = await getEventDetail(db, c.req.param('slug'));
      if (!detail) throw new ApiError(404, 'NOT_FOUND', 'Event not found');
      return c.json(detail);
    })
    .get('/events/:slug/zones/:zoneId/seats', async (c) => {
      const zoneId = parseInput(ZoneId, c.req.param('zoneId'));
      if (!(await findZoneInEvent(db, c.req.param('slug'), zoneId))) {
        throw new ApiError(404, 'NOT_FOUND', 'Zone not found in this event');
      }
      return c.json(await getSeatsForZone(db, zoneId));
    });
}
