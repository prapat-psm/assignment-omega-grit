import type { EventDetail } from '@omega/shared';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiClientError, serverApi } from '@/lib/api';
import { formatEventDate } from '@/lib/format';
import { ZoneStep } from './ZoneStep';

async function getEvent(slug: string): Promise<EventDetail> {
  try {
    return await serverApi.get<EventDetail>(`/events/${encodeURIComponent(slug)}`);
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 404) notFound();
    throw err;
  }
}

/** Screen 2: event info, zone map and ticket count, then on to the seat map. */
type Props = { params: Promise<{ slug: string }> };

export default async function EventDetailPage({ params }: Props) {
  const { slug } = await params;
  const event = await getEvent(slug);

  return (
    <>
      <div className="relative aspect-[16/9] max-h-[420px] w-full bg-surface-2">
        <Image src={event.posterUrl} alt="" fill unoptimized priority className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/40 to-transparent" />
        <div className="relative mx-auto size-full max-w-[1120px]">
          <Link
            href="/"
            aria-label="กลับหน้ารายการงาน"
            className="absolute top-3 left-3 flex size-11 items-center justify-center rounded-full bg-bg/70 text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="size-5"
              fill="none"
              stroke="currentColor"
            >
              <path
                d="M10 3L5 8l5 5"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 px-4 pb-4">
            <h1 className="text-h1 font-semibold md:text-display">{event.title}</h1>
            <p className="text-text-muted">{event.artist}</p>
          </div>
        </div>
      </div>
      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-6 px-4 py-4">
        <ul className="flex flex-wrap gap-2 text-sm">
          <li className="rounded-full border border-border bg-surface px-3 py-1.5 tabular-nums">
            {formatEventDate(event.startsAt)}
          </li>
          <li className="rounded-full border border-border bg-surface px-3 py-1.5">
            {event.venue}
          </li>
        </ul>
        <p className="text-text-muted">{event.description}</p>
        <ZoneStep slug={event.slug} zones={event.zones} />
      </main>
    </>
  );
}
