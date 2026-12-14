import { describe, expect, it } from 'vitest';
import { CONTACT_MESSAGES, contactResolver } from '@/lib/contact-form';

const VALID = { customerName: 'สมชาย ใจดี', email: 'somchai@example.com', phone: '0812345678' };

async function resolve(values: typeof VALID) {
  return contactResolver(values, undefined, { fields: {}, shouldUseNativeValidation: false });
}

describe('contactResolver (shared ContactInfo schema + Thai messages)', () => {
  it('passes valid contact through and trims the name', async () => {
    const { values, errors } = await resolve({ ...VALID, customerName: '  สมชาย ใจดี  ' });
    expect(errors).toEqual({});
    expect(values).toEqual(VALID);
  });

  it.each([
    ['empty name', { customerName: '' }, 'customerName', CONTACT_MESSAGES.customerName.required],
    [
      'spaces-only name',
      { customerName: '   ' },
      'customerName',
      CONTACT_MESSAGES.customerName.required,
    ],
    [
      'name over 100 chars',
      { customerName: 'ก'.repeat(101) },
      'customerName',
      CONTACT_MESSAGES.customerName.tooLong,
    ],
    ['bad email', { email: 'not-an-email' }, 'email', CONTACT_MESSAGES.email],
    ['empty email', { email: '' }, 'email', CONTACT_MESSAGES.email],
    ['short phone', { phone: '123' }, 'phone', CONTACT_MESSAGES.phone],
    ['phone not starting with 0', { phone: '1812345678' }, 'phone', CONTACT_MESSAGES.phone],
    ['phone with 11 digits', { phone: '08123456789' }, 'phone', CONTACT_MESSAGES.phone],
  ] as const)('gives a Thai message for %s', async (_case, patch, field, message) => {
    const { errors } = await resolve({ ...VALID, ...patch });
    expect(errors[field]?.message).toBe(message);
  });

  it('accepts 9- and 10-digit phones starting with 0', async () => {
    expect((await resolve({ ...VALID, phone: '021234567' })).errors).toEqual({});
    expect((await resolve({ ...VALID, phone: '0812345678' })).errors).toEqual({});
  });

  it('reports every invalid field at once', async () => {
    const { errors } = await resolve({ customerName: '', email: 'x', phone: '1' });
    expect(Object.keys(errors).sort()).toEqual(['customerName', 'email', 'phone']);
  });
});
