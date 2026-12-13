import type { Notifier } from '../app';
import type { DrizzleDb } from '../db/client';
import { notifySafely } from '../lib/notify';
import { sweepExpiredHolds } from './holds';

export const SWEEP_EVERY_MS = 30_000;

/**
 * Every `everyMs`, delete expired holds and tell realtime clients those seats are free.
 * Not needed for correctness: seat status already reads an expired hold as available.
 * Safe with several api instances: a row is deleted by exactly one DELETE ... RETURNING,
 * so each seat is notified once. A failed sweep is logged; the next tick tries again.
 * Returns stop().
 */
export function startHoldSweeper(
  db: DrizzleDb,
  notifier: Notifier,
  everyMs = SWEEP_EVERY_MS,
): () => void {
  const timer = setInterval(() => {
    sweepExpiredHolds(db)
      .then((released) =>
        Promise.all(released.map((r) => notifySafely(notifier, { ...r, status: 'available' }))),
      )
      .catch((err: unknown) => console.error('[api] hold sweep failed', err));
  }, everyMs);
  return () => clearInterval(timer);
}
