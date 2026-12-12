import { BOOKING_CODE_ALPHABET, BOOKING_CODE_LENGTH, BOOKING_CODE_PREFIX } from './constants';

/** `OMG-` + 6 random chars. Uniqueness is enforced by the DB, this only makes collisions rare. */
export function generateBookingCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(BOOKING_CODE_LENGTH));
  let code = BOOKING_CODE_PREFIX;
  for (const byte of bytes) {
    code += BOOKING_CODE_ALPHABET[byte % BOOKING_CODE_ALPHABET.length];
  }
  return code;
}
