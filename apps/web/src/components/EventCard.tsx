import { formatSatang, type EventSummary } from '@omega/shared';
import Image from 'next/image';
import Link from 'next/link';
import { formatEventDate } from '@/lib/format';

/** One event on the list page. The whole card links to the event detail. */
export function EventCard({ event }: { event: EventSummary }) {
  return (
    <Link
      href={`/events/${event.slug}`}
      className="group flex w-full flex-col overflow-hidden rounded-card border border-border bg-surface transition-colors duration-150 ease-out hover:border-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
    >
      <div className="relative aspect-[16/9] bg-surface-2">
        {/* Local SVG posters: nothing for the image optimizer to do. */}
        <Image src={event.posterUrl} alt="" fill unoptimized className="object-cover" />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h2 className="text-h2 font-semibold">{event.title}</h2>
        <p className="text-sm text-text-muted">{event.artist}</p>
        <p className="mt-1 flex items-center gap-2 text-sm tabular-nums">
          <CalendarIcon />
          {formatEventDate(event.startsAt)}
        </p>
        <p className="flex items-center gap-2 text-sm">
          <PinIcon />
          {event.venue}
        </p>
        <div className="mt-auto flex items-center justify-between pt-3">
          <p className="text-sm text-text-muted">
            เริ่มต้น{' '}
            <span className="text-base font-semibold text-text tabular-nums">
              {formatSatang(event.minPriceSatang)}
            </span>
          </p>
          <span className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-fg group-hover:bg-primary/90">
            ซื้อบัตร
          </span>
        </div>
      </div>
    </Link>
  );
}

function CalendarIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="size-4 shrink-0 text-text-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <rect x="2" y="3" width="12" height="11" rx="2" />
      <path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" strokeLinecap="round" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="size-4 shrink-0 text-text-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M8 14.5s4.5-4.2 4.5-8a4.5 4.5 0 0 0-9 0c0 3.8 4.5 8 4.5 8z" />
      <circle cx="8" cy="6.5" r="1.5" />
    </svg>
  );
}
