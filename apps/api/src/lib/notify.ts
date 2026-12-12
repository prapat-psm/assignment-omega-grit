import type { SeatChangeEvent } from '@omega/shared';
import type { Notifier } from '../app';

/**
 * Seat changes are already committed when we notify, so a realtime failure must not turn a
 * successful request into a 500. Clients still catch up on their next poll (spec: SSE ➝ polling).
 */
export async function notifySafely(notifier: Notifier, change: SeatChangeEvent): Promise<void> {
  try {
    await notifier.notify(change);
  } catch (err) {
    console.error('[api] seat change notify failed', err);
  }
}
