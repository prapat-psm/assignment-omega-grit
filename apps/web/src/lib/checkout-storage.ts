import { ContactInfo } from '@omega/shared';

/**
 * Contact details typed on checkout, kept until the mock payment page sends them (spec §12.2).
 * sessionStorage: one tab only, gone when the tab closes, never sent to the server by itself.
 * Browser-only: call from effects or event handlers, never while rendering on the server.
 */
const key = (holdId: string) => `checkout:${holdId}`;

export function saveContact(holdId: string, contact: ContactInfo): void {
  sessionStorage.setItem(key(holdId), JSON.stringify(contact));
}

/** The saved contact, or null when missing, broken JSON or no longer valid. */
export function loadContact(holdId: string): ContactInfo | null {
  const raw = sessionStorage.getItem(key(holdId));
  if (raw === null) return null;
  try {
    const parsed = ContactInfo.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function clearContact(holdId: string): void {
  sessionStorage.removeItem(key(holdId));
}

/**
 * How a hold ended in this tab. Next keeps left pages alive (hidden), so browser back can show
 * checkout or payment again for a hold that is already paid or given back. Those pages read
 * this and leave instead of showing a form for a dead hold.
 */
export type HoldOutcome = { kind: 'booked'; code: string } | { kind: 'released' };

const outcomeKey = (holdId: string) => `hold-outcome:${holdId}`;
// Booking codes are `OMG-XXXXXX` (seed: `SEED-1001`). Anything else could be a crafted path.
const BOOKING_CODE = /^[A-Z0-9-]+$/;

export function saveHoldOutcome(holdId: string, outcome: HoldOutcome): void {
  sessionStorage.setItem(outcomeKey(holdId), JSON.stringify(outcome));
}

/** The outcome, or null while the hold is still open (or the data is broken or tampered). */
export function loadHoldOutcome(holdId: string): HoldOutcome | null {
  const raw = sessionStorage.getItem(outcomeKey(holdId));
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as Partial<{ kind: string; code: unknown }>;
    if (value.kind === 'released') return { kind: 'released' };
    if (value.kind === 'booked' && typeof value.code === 'string' && BOOKING_CODE.test(value.code))
      return { kind: 'booked', code: value.code };
    return null;
  } catch {
    return null;
  }
}
