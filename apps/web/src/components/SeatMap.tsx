'use client';

import type { Seat } from '@omega/shared';
import type { CSSProperties } from 'react';
import { SEAT_STATE_LABEL, SeatButton, SeatGlyph, type SeatVisual } from './SeatButton';

export type SeatMapProps = {
  seats: Seat[];
  /** How many tickets the user asked for: at most this many seats can be selected. */
  qty: number;
  selected: string[];
  onToggle: (seatId: string) => void;
  /** Zone color from the API, for the outline of free seats. */
  zoneColor?: string;
};

const LEGEND: SeatVisual[] = ['available', 'selected', 'held', 'booked'];

/** Rows in label order (A, B, ...), seats in number order. */
function byRow(seats: Seat[]): [string, Seat[]][] {
  const rows = new Map<string, Seat[]>();
  for (const seat of seats) rows.set(seat.rowLabel, [...(rows.get(seat.rowLabel) ?? []), seat]);
  return [...rows.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, row]) => [label, row.sort((a, b) => a.number - b.number)]);
}

/**
 * Seat grid of one zone (screen 3). Stage on top, row letter at the left of each row.
 * A wide zone scrolls sideways inside its box, never the whole page (DESIGN.md §6).
 */
export function SeatMap({ seats, qty, selected, onToggle, zoneColor }: SeatMapProps) {
  const full = selected.length >= qty;
  // Zone color comes from the API (DESIGN.md §3: the one allowed inline color).
  const zoneStyle = { '--zone': zoneColor ?? 'var(--color-text-muted)' } as CSSProperties;

  return (
    <div className="flex flex-col gap-4">
      <div
        role="group"
        aria-label="ผังที่นั่ง"
        style={zoneStyle}
        className="overflow-x-auto overscroll-x-contain rounded-card border border-border bg-surface p-4"
      >
        <div className="mx-auto flex w-max min-w-full flex-col items-center gap-1.5">
          <div
            aria-hidden
            className="mb-3 flex h-6 w-full items-center justify-center rounded-control bg-surface-2 text-xs font-semibold tracking-[0.3em] text-text-muted"
          >
            STAGE
          </div>
          {byRow(seats).map(([label, row]) => (
            <div
              key={label}
              role="group"
              aria-label={`แถว ${label}`}
              className="flex items-center gap-1.5"
            >
              <span aria-hidden className="w-5 text-center text-sm font-semibold text-text-muted">
                {label}
              </span>
              {row.map((seat) => {
                const isSelected = selected.includes(seat.id);
                return (
                  <SeatButton
                    key={seat.id}
                    rowLabel={seat.rowLabel}
                    number={seat.number}
                    status={seat.status}
                    selected={isSelected}
                    onClick={() => {
                      if (seat.status !== 'available') return;
                      if (!isSelected && full) return;
                      onToggle(seat.id);
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <ul
        aria-label="คำอธิบายสถานะที่นั่ง"
        style={zoneStyle}
        className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm text-text-muted"
      >
        {LEGEND.map((visual) => (
          <li key={visual} className="flex items-center gap-2">
            <SeatGlyph visual={visual} />
            {SEAT_STATE_LABEL[visual]}
          </li>
        ))}
      </ul>
    </div>
  );
}
