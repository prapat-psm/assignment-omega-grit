import { describe, expect, it } from 'vitest';
import { closedHoldPath, paymentMethodLabel, seatList, seatMapPath } from '@/lib/checkout';
import { HOLD } from './fixtures';

describe('checkout helpers', () => {
  it('links back to the seat map of the held zone with the same ticket count', () => {
    expect(seatMapPath(HOLD)).toBe(
      `/events/${HOLD.event.slug}/zones/${HOLD.zoneId}?qty=${HOLD.seats.length}`,
    );
  });

  it('sends a paid hold to its ticket and a released one back to the seat map', () => {
    expect(closedHoldPath(HOLD, { kind: 'booked', code: 'OMG-K7Q2MX' })).toBe(
      '/bookings/OMG-K7Q2MX',
    );
    expect(closedHoldPath(HOLD, { kind: 'released' })).toBe(seatMapPath(HOLD));
  });

  it('lists seats as "A1, A2"', () => {
    expect(seatList(HOLD.seats)).toBe('A1, A2');
  });

  it.each([
    ['promptpay', 'PromptPay'],
    ['card', 'บัตรเครดิต/เดบิต'],
    ['mobile_banking', 'Mobile Banking'],
  ] as const)('labels %s as %s', (method, label) => {
    expect(paymentMethodLabel(method)).toBe(label);
  });
});
