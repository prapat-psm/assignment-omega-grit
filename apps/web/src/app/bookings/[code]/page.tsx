import { formatSatang, type Booking } from '@omega/shared';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MockBanner } from '@/components/MockBanner';
import { TicketQr } from '@/components/TicketQr';
import { ApiClientError, serverApi } from '@/lib/api';
import { paymentMethodLabel, seatList } from '@/lib/checkout';
import { formatEventDate } from '@/lib/format';

type Props = { params: Promise<{ code: string }> };

async function load(code: string): Promise<Booking> {
  try {
    return await serverApi.get<Booking>(`/bookings/${encodeURIComponent(code)}`);
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 404) notFound();
    throw err;
  }
}

/**
 * Screen 5: booking done + e-ticket. The API already masks email and phone, so this page
 * can be opened again from the QR (it encodes this page's own URL) without leaking contact data.
 */
export default async function BookingPage({ params }: Props) {
  const { code } = await params;
  const booking = await load(code);
  const { event } = booking;

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-4 px-4 py-6">
      <header className="flex flex-col items-center gap-2 text-center">
        <span
          aria-hidden
          className="flex size-14 items-center justify-center rounded-full bg-success/15 text-success"
        >
          <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor">
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <h1 className="text-display font-semibold">จองสำเร็จ!</h1>
        <p className="text-sm text-text-muted">แสดง QR นี้พร้อมบัตรประชาชนที่หน้างาน</p>
      </header>

      <MockBanner />

      <article
        aria-label="บัตรเข้างาน"
        className="overflow-hidden rounded-card border border-border bg-surface"
      >
        <div className="flex flex-col gap-1 p-4">
          <h2 className="text-h2 font-semibold">{event.title}</h2>
          <p className="text-sm text-text-muted">{event.artist}</p>
          <p className="text-sm tabular-nums">{formatEventDate(event.startsAt)}</p>
          <p className="text-sm text-text-muted">{event.venue}</p>
        </div>

        {/* Perforated divider: dashed line with a notch on each side, like a paper ticket. */}
        <div aria-hidden className="relative h-6">
          <span className="absolute top-0 -left-3 size-6 rounded-full border border-border bg-bg" />
          <span className="absolute top-1/2 right-4 left-4 border-t-2 border-dashed border-border" />
          <span className="absolute top-0 -right-3 size-6 rounded-full border border-border bg-bg" />
        </div>

        <div className="flex flex-col items-center gap-4 p-4">
          <TicketQr
            value={`/bookings/${booking.code}`}
            label={`QR ของการจอง ${booking.code}`}
            className="w-56"
          />
          <p className="flex flex-col items-center gap-1">
            <span className="text-xs text-text-muted">รหัสการจอง</span>
            <span className="font-mono text-h1 font-semibold tracking-wider">{booking.code}</span>
          </p>
          <dl className="grid w-full grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-text-muted">โซน</dt>
            <dd className="text-right font-semibold">{booking.zone.name}</dd>
            <dt className="text-text-muted">ที่นั่ง</dt>
            <dd className="text-right font-semibold">{seatList(booking.seats)}</dd>
            <dt className="text-text-muted">ชื่อ</dt>
            <dd className="text-right">{booking.customerName}</dd>
            <dt className="text-text-muted">อีเมล</dt>
            <dd className="text-right">{booking.emailMasked}</dd>
            <dt className="text-text-muted">เบอร์โทร</dt>
            <dd className="text-right tabular-nums">{booking.phoneMasked}</dd>
            <dt className="text-text-muted">ยอดรวม</dt>
            <dd className="text-right font-semibold tabular-nums">
              {formatSatang(booking.totalSatang)}
            </dd>
          </dl>
          <p className="text-sm text-text-muted">
            ชำระผ่าน {paymentMethodLabel(booking.paymentMethod)} (จำลอง)
          </p>
        </div>
      </article>

      <Link
        href="/"
        className="inline-flex min-h-12 items-center justify-center rounded-control bg-primary px-5 font-semibold text-primary-fg shadow-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        กลับหน้าแรก
      </Link>
    </main>
  );
}
