'use client';

import { MAX_SEATS_PER_BOOKING } from '@omega/shared';
import { clsx } from 'clsx';

export type QtyPickerProps = {
  value: number;
  /** Seats still free in the chosen zone. The picker also caps at 6 per booking. */
  max: number;
  onChange: (value: number) => void;
};

const stepButton = clsx(
  'flex size-12 items-center justify-center rounded-control border border-border bg-surface-2 text-2xl text-text',
  'transition-colors duration-150 ease-out motion-reduce:transition-none hover:border-text-muted',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
  'disabled:cursor-not-allowed disabled:opacity-40',
);

/** Ticket count stepper: 1..min(6, max). */
export function QtyPicker({ value, max, onChange }: QtyPickerProps) {
  const upper = Math.max(1, Math.min(MAX_SEATS_PER_BOOKING, max));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label="ลดจำนวนบัตร"
          disabled={value <= 1}
          onClick={() => onChange(value - 1)}
          className={stepButton}
        >
          −
        </button>
        <span role="status" className="min-w-8 text-center text-h1 font-semibold tabular-nums">
          {value}
        </span>
        <button
          type="button"
          aria-label="เพิ่มจำนวนบัตร"
          disabled={value >= upper}
          onClick={() => onChange(value + 1)}
          className={stepButton}
        >
          +
        </button>
      </div>
      <p className="text-sm text-text-muted">สูงสุด {MAX_SEATS_PER_BOOKING} ใบต่อการจอง</p>
    </div>
  );
}
