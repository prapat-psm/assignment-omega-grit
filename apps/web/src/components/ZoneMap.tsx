'use client';

import { formatSatang, type ZoneWithAvailability } from '@omega/shared';
import { clsx } from 'clsx';
import type { CSSProperties } from 'react';

export type ZoneMapProps = {
  zones: ZoneWithAvailability[];
  selectedId?: string;
  onSelect: (zoneId: string) => void;
};

// Front rows are narrower, back rows wider, like a theatre seen from above.
export const ZONE_WIDTHS = ['w-3/5', 'w-4/5', 'w-full'];

/** Simplified stage map: stage bar on top, one tappable block per zone (DESIGN.md §4). */
export function ZoneMap({ zones, selectedId, onSelect }: ZoneMapProps) {
  const ordered = [...zones].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div
      role="group"
      aria-label="ผังโซน"
      className="mx-auto flex w-full max-w-xl flex-col items-center gap-3"
    >
      <div
        aria-hidden
        className="mb-2 flex h-10 w-4/5 items-center justify-center rounded-control bg-surface-2 text-sm font-semibold tracking-[0.3em] text-text-muted"
      >
        STAGE
      </div>
      {ordered.map((zone, i) => {
        const soldOut = zone.availableSeats === 0;
        const selected = zone.id === selectedId;
        return (
          <button
            key={zone.id}
            type="button"
            disabled={soldOut}
            aria-pressed={selected}
            onClick={() => onSelect(zone.id)}
            // Zone color comes from the API (DESIGN.md §3: the one allowed inline color).
            style={{ '--zone': zone.color } as CSSProperties}
            className={clsx(
              ZONE_WIDTHS[Math.min(i, ZONE_WIDTHS.length - 1)],
              'relative flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-control border-2 px-3 py-2',
              'border-(--zone) bg-(--zone)/15 text-text',
              'transition-colors duration-150 ease-out motion-reduce:transition-none',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              'disabled:cursor-not-allowed disabled:border-border disabled:bg-surface disabled:text-text-muted',
              selected && 'outline-2 outline-offset-2 outline-text',
            )}
          >
            <span className="font-semibold">{zone.name}</span>
            <span className="text-sm tabular-nums">
              {formatSatang(zone.priceSatang)} · {soldOut ? 'เต็ม' : `ว่าง ${zone.availableSeats} ที่`}
            </span>
            {selected && (
              <span
                aria-hidden
                className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-text text-bg"
              >
                <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor">
                  <path d="M3 8.5l3 3 7-7" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
