/** How long seats stay held while the user checks out (10 minutes). */
export const HOLD_TTL_MS = 600_000;

/** Max seats in one booking. One booking = one zone. */
export const MAX_SEATS_PER_BOOKING = 6;

/** Booking code alphabet without look-alikes (no I, L, O, 0, 1). */
export const BOOKING_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const BOOKING_CODE_LENGTH = 6;
export const BOOKING_CODE_PREFIX = 'OMG-';
