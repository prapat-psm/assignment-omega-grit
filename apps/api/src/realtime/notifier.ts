import { SeatChangeEvent } from '@omega/shared';
import type postgres from 'postgres';
import type { Notifier } from '../app';

export const SEAT_CHANNEL = 'seat_changes';

type Listener = (change: SeatChangeEvent) => void;

/** Payload of a demo reset on the same channel. Not a seat change, so it has no eventId. */
const RESET_PAYLOAD = JSON.stringify({ type: 'reset' });

/**
 * Realtime seat changes over Postgres LISTEN/NOTIFY, so every api instance sees every change.
 * One shared LISTEN connection per process (opened on the first subscribe), fanned out in
 * memory by eventId: 1,000 open streams cost one database connection, not 1,000.
 */
export function createPgNotifier(sql: postgres.Sql): Notifier {
  const listeners = new Map<string, Set<Listener>>();
  const resetListeners = new Set<() => void>();
  let listening: Promise<unknown> | undefined;

  function dispatch(payload: string) {
    if (payload === RESET_PAYLOAD) {
      for (const onReset of resetListeners) onReset();
      return;
    }
    const parsed = SeatChangeEvent.safeParse(safeJson(payload));
    if (!parsed.success) {
      console.error('[api] ignored a malformed seat_changes payload');
      return;
    }
    for (const listener of listeners.get(parsed.data.eventId) ?? []) listener(parsed.data);
  }

  return {
    async notify(change) {
      await sql.notify(SEAT_CHANNEL, JSON.stringify(change));
    },
    async notifyReset() {
      await sql.notify(SEAT_CHANNEL, RESET_PAYLOAD);
    },
    async subscribe(eventId, listener, onReset) {
      listening ??= sql.listen(SEAT_CHANNEL, dispatch).catch((err: unknown) => {
        // Let the next subscribe try again; this caller gets the error.
        listening = undefined;
        console.error('[api] LISTEN seat_changes failed', err);
        throw err;
      });
      // Wait for LISTEN: a change sent before it is ready would be lost without anyone knowing.
      await listening;
      const set = listeners.get(eventId) ?? new Set<Listener>();
      set.add(listener);
      listeners.set(eventId, set);
      if (onReset) resetListeners.add(onReset);
      return () => {
        if (onReset) resetListeners.delete(onReset);
        set.delete(listener);
        if (set.size === 0) listeners.delete(eventId);
      };
    },
  };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
