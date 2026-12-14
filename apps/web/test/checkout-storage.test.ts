import type { ContactInfo } from '@omega/shared';
import { afterEach, describe, expect, it } from 'vitest';
import {
  clearContact,
  loadContact,
  loadHoldOutcome,
  saveContact,
  saveHoldOutcome,
} from '@/lib/checkout-storage';

const HOLD_ID = '00000000-0000-4000-8000-0000000000b1';
const CONTACT: ContactInfo = {
  customerName: 'สมชาย ใจดี',
  email: 'somchai@example.com',
  phone: '0812345678',
};

afterEach(() => sessionStorage.clear());

describe('checkout contact storage', () => {
  it('saves under checkout:{holdId} and loads it back', () => {
    saveContact(HOLD_ID, CONTACT);
    expect(sessionStorage.getItem(`checkout:${HOLD_ID}`)).not.toBeNull();
    expect(loadContact(HOLD_ID)).toEqual(CONTACT);
  });

  it('returns null when nothing was saved for this hold', () => {
    saveContact('another-hold', CONTACT);
    expect(loadContact(HOLD_ID)).toBeNull();
  });

  it('returns null for broken or tampered data instead of throwing', () => {
    sessionStorage.setItem(`checkout:${HOLD_ID}`, '{not json');
    expect(loadContact(HOLD_ID)).toBeNull();
    sessionStorage.setItem(`checkout:${HOLD_ID}`, JSON.stringify({ ...CONTACT, phone: '123' }));
    expect(loadContact(HOLD_ID)).toBeNull();
  });

  it('clears the saved contact', () => {
    saveContact(HOLD_ID, CONTACT);
    clearContact(HOLD_ID);
    expect(loadContact(HOLD_ID)).toBeNull();
  });
});

describe('hold outcome storage', () => {
  it('remembers that a hold was paid, with its booking code', () => {
    saveHoldOutcome(HOLD_ID, { kind: 'booked', code: 'OMG-K7Q2MX' });
    expect(loadHoldOutcome(HOLD_ID)).toEqual({ kind: 'booked', code: 'OMG-K7Q2MX' });
  });

  it('remembers that a hold was given back to pick other seats', () => {
    saveHoldOutcome(HOLD_ID, { kind: 'released' });
    expect(loadHoldOutcome(HOLD_ID)).toEqual({ kind: 'released' });
  });

  it('returns null for an open hold', () => {
    saveHoldOutcome('another-hold', { kind: 'released' });
    expect(loadHoldOutcome(HOLD_ID)).toBeNull();
  });

  it.each([
    ['broken JSON', '{not json'],
    ['unknown kind', JSON.stringify({ kind: 'lost' })],
    ['a code that is not a booking code', JSON.stringify({ kind: 'booked', code: '../admin' })],
  ])('returns null for %s instead of trusting it', (_name, raw) => {
    sessionStorage.setItem(`hold-outcome:${HOLD_ID}`, raw);
    expect(loadHoldOutcome(HOLD_ID)).toBeNull();
  });
});
