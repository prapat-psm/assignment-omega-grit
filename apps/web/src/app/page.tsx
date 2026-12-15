import type { EventSummary } from '@omega/shared';
import Link from 'next/link';
import { EventCard } from '@/components/EventCard';
import { serverApi } from '@/lib/api';

/** Screen 1: events on sale. Fresh on every request; API errors fall to error.tsx. */
export default async function HomePage() {
  const events = await serverApi.get<EventSummary[]>('/events');

  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center px-4">
          <Link href="/" className="text-h2 font-bold tracking-tight">
            Omega <span className="text-primary">Live</span>
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-4 py-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-display font-bold">คอนเสิร์ตที่เปิดขาย</h1>
          <p className="text-text-muted">เลือกงานเพื่อจองที่นั่ง</p>
        </div>
        {events.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
            <p className="text-h2 font-semibold">ยังไม่มีงานที่เปิดขาย</p>
            <p className="text-text-muted">แวะกลับมาดูใหม่อีกครั้งเร็ว ๆ นี้</p>
            <Link
              href="/"
              className="inline-flex min-h-12 items-center rounded-control bg-surface-2 px-5 font-semibold text-text hover:bg-border"
            >
              โหลดใหม่
            </Link>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <li key={event.id} className="flex">
                <EventCard event={event} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
