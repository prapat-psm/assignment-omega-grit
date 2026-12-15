import { clsx } from 'clsx';

/** Bar size per map. Skeletons copy these heights (events and seat loading.tsx). */
const SIZES = {
  zones: 'mb-2 h-12 w-4/5 text-base md:h-14 md:text-lg',
  seats: 'mb-3 h-8 w-full text-sm',
} as const;

/**
 * STAGE marker on top of the zone map and the seat map (DESIGN.md §4), one look for both:
 * a bright top edge like stage lights fading into the bar, bold white text (AA contrast).
 * Decorative: the maps already say where the stage is in their seat and zone order.
 */
export function Stage({ size }: { size: keyof typeof SIZES }) {
  return (
    <div
      aria-hidden
      className={clsx(
        'flex items-center justify-center rounded-control border-t-4 border-text bg-gradient-to-b from-text/30 to-surface-2 font-bold tracking-[0.4em] text-text',
        SIZES[size],
      )}
    >
      STAGE
    </div>
  );
}
