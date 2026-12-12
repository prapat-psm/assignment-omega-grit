import { describe, expect, it } from 'vitest';
import { maskEmail, maskPhone } from '../src/mask';

describe('maskEmail', () => {
  it('keeps the first 2 chars of the local part and the domain', () => {
    expect(maskEmail('somchai@example.com')).toBe('so***@example.com');
  });

  it('hides the whole local part when it is 1 char', () => {
    expect(maskEmail('a@x.io')).toBe('***@x.io');
  });

  it('always hides at least one char of a short local part', () => {
    expect(maskEmail('ab@x.com')).toBe('a***@x.com');
    expect(maskEmail('abc@x.com')).toBe('ab***@x.com');
  });

  it('masks everything when there is no @', () => {
    expect(maskEmail('not-an-email')).toBe('***');
  });
});

describe('maskPhone', () => {
  it('keeps the first 2 and last 3 digits', () => {
    expect(maskPhone('0812345678')).toBe('08*****678');
  });

  it('works for 9-digit landlines', () => {
    expect(maskPhone('021234567')).toBe('02****567');
  });

  it('masks everything when too short to show both ends', () => {
    expect(maskPhone('12345')).toBe('*****');
  });
});
