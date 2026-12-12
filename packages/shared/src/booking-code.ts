import { BOOKING_CODE_ALPHABET, BOOKING_CODE_LENGTH, BOOKING_CODE_PREFIX } from './constants';

// Largest multiple of the alphabet size that fits in a byte. Bytes at or above it are
// skipped (rejection sampling) so every character is equally likely (no modulo bias).
const UNBIASED_LIMIT = 256 - (256 % BOOKING_CODE_ALPHABET.length);

/** `OMG-` + 6 random chars. Uniqueness is enforced by the DB, this only makes collisions rare. */
export function generateBookingCode(): string {
  let chars = '';
  while (chars.length < BOOKING_CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(BOOKING_CODE_LENGTH))) {
      if (byte < UNBIASED_LIMIT && chars.length < BOOKING_CODE_LENGTH) {
        chars += BOOKING_CODE_ALPHABET[byte % BOOKING_CODE_ALPHABET.length];
      }
    }
  }
  return BOOKING_CODE_PREFIX + chars;
}
