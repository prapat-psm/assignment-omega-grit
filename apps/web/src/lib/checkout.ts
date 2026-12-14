import type { Hold, PaymentMethod } from '@omega/shared';
import type { HoldOutcome } from './checkout-storage';

/** Seat map of the held zone, asking for the same number of tickets again. */
export function seatMapPath(hold: Pick<Hold, 'event' | 'zoneId' | 'seats'>): string {
  return `/events/${hold.event.slug}/zones/${hold.zoneId}?qty=${hold.seats.length}`;
}

/** Where to go instead of checkout once the hold is closed: its ticket, or pick seats again. */
export function closedHoldPath(
  hold: Pick<Hold, 'event' | 'zoneId' | 'seats'>,
  outcome: HoldOutcome,
): string {
  return outcome.kind === 'booked' ? `/bookings/${outcome.code}` : seatMapPath(hold);
}

/** `[{A,1},{A,2}]` ➝ `"A1, A2"`. */
export function seatList(seats: { rowLabel: string; number: number }[]): string {
  return seats.map((s) => `${s.rowLabel}${s.number}`).join(', ');
}

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  promptpay: 'PromptPay',
  card: 'บัตรเครดิต/เดบิต',
  mobile_banking: 'Mobile Banking',
};

export function paymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHOD_LABELS[method];
}
