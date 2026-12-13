import type { ContactInfo } from '@omega/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { clearContact, loadContact, saveContact } from '@/lib/checkout-storage';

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
