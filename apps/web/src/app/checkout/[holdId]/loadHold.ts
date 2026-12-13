import type { Hold } from '@omega/shared';
import { notFound } from 'next/navigation';
import { ApiClientError, serverApi } from '@/lib/api';

/**
 * The hold for both checkout screens. null = expired (410): the page shows the expired sheet.
 * 404 (never existed, released, or already swept) and 400 (not a uuid) ➝ not-found page.
 * Anything else (5xx, network) bubbles up to error.tsx with its retry button.
 */
export async function loadHold(holdId: string): Promise<Hold | null> {
  try {
    return await serverApi.get<Hold>(`/holds/${encodeURIComponent(holdId)}`);
  } catch (err) {
    if (err instanceof ApiClientError) {
      if (err.code === 'HOLD_EXPIRED') return null;
      if (err.status === 404 || err.status === 400) notFound();
    }
    throw err;
  }
}
