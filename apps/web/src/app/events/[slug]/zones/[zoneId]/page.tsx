import { formatSatang, type EventDetail, type Seat } from '@omega/shared';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ApiClientError, serverApi } from '@/lib/api';
import { parseQty } from '@/lib/qty';
import { SeatStep } from './SeatStep';

type Props = {
  params: Promise<{ slug: string; zoneId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function load(slug: string, zoneId: string): Promise<[EventDetail, Seat[]]> {
  try {
    const path = `/events/${encodeURIComponent(slug)}`;
    return await Promise.all([
      serverApi.get<EventDetail>(path),
      serverApi.get<Seat[]>(`${path}/zones/${encodeURIComponent(zoneId)}/seats`),
    ]);
  } catch (err) {
    // 404: unknown event or zone. 400: zone id is not a uuid. Both mean "no such page".
    if (err instanceof ApiClientError && (err.status === 404 || err.status === 400)) notFound();
    throw err;
  }
}

/** Screen 3: pick seats in one zone, live, then hold them and go to checkout. */
export default async function SeatPage({ params, searchParams }: Props) {
  const { slug, zoneId } = await params;
  const [event, seats] = await load(slug, zoneId);
  const zone = event.zones.find((z) => z.id === zoneId);
  if (!zone) notFound();
  const qty = parseQty((await searchParams).qty, zone.availableSeats);
  // Odd or stale ?qty= (0, abc, 9, more than is left): pick the zone and count again.
  if (qty === null) redirect(`/events/${event.slug}`);

  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-4 px-4 py-3">
      <header className="flex items-center gap-3">
        <Link
          href={`/events/${event.slug}`}
          aria-label="กลับไปเลือกโซน"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <svg aria-hidden viewBox="0 0 16 16" className="size-5" fill="none" stroke="currentColor">
            <path d="M10 3L5 8l5 5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
        <div className="flex min-w-0 flex-col">
          <h1 className="text-h1 font-semibold">
            {zone.name} · <span className="tabular-nums">{formatSatang(zone.priceSatang)}</span>
          </h1>
          <p className="truncate text-sm text-text-muted">
            {event.title} · เลือก {qty} ที่นั่ง
          </p>
        </div>
      </header>
      <SeatStep slug={event.slug} eventId={event.id} zone={zone} qty={qty} initialSeats={seats} />
    </main>
  );
}
