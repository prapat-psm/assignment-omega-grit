'use client';

import { SeatChangeEvent } from '@omega/shared';
import { useEffect, useRef, useState } from 'react';

/** Spec: when realtime is down, poll the seats every 5 s instead. */
export const POLL_EVERY_MS = 5_000;

function parseChange(data: string): SeatChangeEvent | undefined {
  try {
    const parsed = SeatChangeEvent.safeParse(JSON.parse(data));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Live seat changes of one event over SSE (`/api/events/:slug/stream`), with a safe fallback:
 * - `error`: poll `refetch` every 5 s until the stream is back. A network blip leaves the
 *   EventSource retrying by itself; a non-200 answer (500 when realtime is down) closes it
 *   for good, so polling keeps going.
 * - every `open`, the first one too: changes sent before it were missed (the server-rendered
 *   seats are older than the subscription, a reconnect lost what happened while away), so
 *   reload once and stop polling.
 * - `reset` (demo data wiped, every id changed): reload. The server then closes the stream and
 *   the browser reconnects under the new event id.
 * `live` says whether changes arrive in realtime right now (for the "อัปเดตสด" pill).
 */
export function useSeatStream(
  slug: string,
  onChange: (change: SeatChangeEvent) => void,
  refetch: () => void,
): { live: boolean } {
  const [live, setLive] = useState(false);
  // Latest callbacks without reopening the stream on every render.
  const onChangeRef = useRef(onChange);
  const refetchRef = useRef(refetch);
  useEffect(() => {
    onChangeRef.current = onChange;
    refetchRef.current = refetch;
  });

  useEffect(() => {
    const source = new EventSource(`/api/events/${encodeURIComponent(slug)}/stream`);
    let poll: ReturnType<typeof setInterval> | undefined;

    const stopPolling = () => {
      clearInterval(poll);
      poll = undefined;
    };

    source.addEventListener('open', () => {
      stopPolling();
      setLive(true);
      refetchRef.current();
    });
    source.addEventListener('seat', (e) => {
      const change = parseChange((e as MessageEvent<string>).data);
      if (change) onChangeRef.current(change);
    });
    source.addEventListener('reset', () => refetchRef.current());
    source.addEventListener('error', () => {
      setLive(false);
      // The browser gave up (non-200 answer): make that final, polling takes over.
      if (source.readyState === EventSource.CLOSED) source.close();
      poll ??= setInterval(() => refetchRef.current(), POLL_EVERY_MS);
    });

    return () => {
      source.close();
      stopPolling();
    };
  }, [slug]);

  return { live };
}
