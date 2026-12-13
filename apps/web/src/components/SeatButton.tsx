'use client';

import type { SeatStatus } from '@omega/shared';
import { clsx } from 'clsx';

export type SeatButtonProps = {
  rowLabel: string;
  number: number;
  status: SeatStatus;
  selected: boolean;
  onClick: () => void;
};

/** What a screen reader hears after "แถว A ที่นั่ง 5". Same words as the legend. */
export const SEAT_STATE_LABEL = {
  available: 'ว่าง',
  selected: 'ที่เลือก',
  held: 'กำลังถูกจอง',
  booked: 'จองแล้ว',
} as const;
export type SeatVisual = keyof typeof SEAT_STATE_LABEL;

/**
 * The four looks of a seat, told apart by shape as well as color (DESIGN.md §4):
 * outline = free, check = mine, diagonal stripes = someone is holding it, cross = booked.
 * Used by the legend too, so the legend always matches the map.
 */
export function SeatGlyph({ visual, label }: { visual: SeatVisual; label?: string | number }) {
  return (
    <span
      aria-hidden
      className={clsx(
        'flex size-8 shrink-0 items-center justify-center rounded-seat border-2 text-xs font-semibold tabular-nums',
        visual === 'available' && 'border-(--zone) bg-(--zone)/15 text-text',
        visual === 'selected' && 'border-primary bg-primary text-primary-fg',
        visual === 'held' &&
          'border-text-muted bg-[repeating-linear-gradient(45deg,var(--color-text-muted)_0_2px,transparent_2px_6px)]',
        visual === 'booked' && 'border-seat-booked bg-seat-booked text-text-muted',
      )}
    >
      {visual === 'available' && label}
      {visual === 'selected' && (
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor">
          <path d="M3 8.5l3 3 7-7" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
      {visual === 'booked' && (
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor">
          <path d="M4 4l8 8M12 4l-8 8" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
    </span>
  );
}

/** One 32px seat. Only a free seat (or one already picked) can be pressed. */
export function SeatButton({ rowLabel, number, status, selected, onClick }: SeatButtonProps) {
  const visual: SeatVisual = selected ? 'selected' : status;
  const pickable = status === 'available';
  return (
    <button
      type="button"
      disabled={!pickable}
      aria-pressed={pickable ? selected : undefined}
      aria-label={`แถว ${rowLabel} ที่นั่ง ${number} ${SEAT_STATE_LABEL[visual]}`}
      onClick={onClick}
      className={clsx(
        'rounded-seat transition-transform duration-150 ease-out motion-reduce:transition-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        pickable ? 'active:scale-95' : 'cursor-not-allowed',
      )}
    >
      <SeatGlyph visual={visual} label={number} />
    </button>
  );
}
