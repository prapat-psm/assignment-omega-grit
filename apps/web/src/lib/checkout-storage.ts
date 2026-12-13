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
