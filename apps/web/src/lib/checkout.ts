import type { Hold, PaymentMethod } from '@omega/shared';

/** Seat map of the held zone, asking for the same number of tickets again. */
export function seatMapPath(hold: Pick<Hold, 'event' | 'zoneId' | 'seats'>): string {
  return `/events/${hold.event.slug}/zones/${hold.zoneId}?qty=${hold.seats.length}`;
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
