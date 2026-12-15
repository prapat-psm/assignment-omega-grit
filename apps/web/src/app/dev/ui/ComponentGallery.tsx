'use client';

import type { PaymentMethod } from '@omega/shared';
import { useState, type ReactNode } from 'react';
import { Countdown } from '@/components/Countdown';
import { EventCard } from '@/components/EventCard';
import { ExpiredSheet } from '@/components/ExpiredSheet';
import { MockBanner } from '@/components/MockBanner';
import { OrderSummary } from '@/components/OrderSummary';
import { OrderSummarySkeleton } from '@/components/OrderSummarySkeleton';
import { PaymentMethodPicker } from '@/components/PaymentMethodPicker';
import { QtyPicker } from '@/components/QtyPicker';
import { SeatButton } from '@/components/SeatButton';
import { SeatMap } from '@/components/SeatMap';
import { StickyBar } from '@/components/StickyBar';
import { StickyBarSkeleton } from '@/components/StickyBarSkeleton';
import { TicketQr } from '@/components/TicketQr';
import { Toast, type ToastTone } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';
import { ZoneMap } from '@/components/ZoneMap';
import { formatSatang } from '@omega/shared';
import { Section } from './Section';
import { SAMPLE_EVENT, SAMPLE_NOW, SAMPLE_SEATS, SAMPLE_ZONES, sampleHold } from './samples';

/**
 * Preview box. `transform` makes it the containing block of fixed children (Toast,
 * ExpiredSheet), so overlays stay inside the box instead of covering this page.
 */
function Frame({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <figure className="flex min-w-0 flex-col gap-1.5">
      <figcaption className="text-xs text-text-muted">{label}</figcaption>
      <div
        className={`relative overflow-hidden rounded-card border border-border bg-bg [transform:translateZ(0)] ${className ?? ''}`}
      >
        {children}
      </div>
    </figure>
  );
}

/** Scrollable box with a StickyBar at the bottom: the bar sticks to the box, not the page. */
function StickyFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Frame label={label}>
      <div className="flex h-44 flex-col overflow-y-auto">
        <div className="flex-1 px-4 py-3 text-sm text-text-muted">
          เนื้อหาของหน้า (เลื่อนในกล่องนี้ได้) · footer พื้นหลังเต็มกว้าง เนื้อหาข้างในกว้างเท่า container
          <div className="h-40" />
        </div>
        {children}
      </div>
    </Frame>
  );
}

/** Preview only: seats and countdowns here need no reaction. */
const noop = () => undefined;

const TONES: { tone: ToastTone; message: string }[] = [
  { tone: 'danger', message: 'ที่นั่ง A3 เพิ่งถูกจอง' },
  { tone: 'success', message: 'ล็อกที่นั่งแล้ว' },
  { tone: 'info', message: 'อัปเดตทุก 5 วินาที' },
];

/** Every component in src/components with made-up data, so each state can be checked by eye. */
export function ComponentGallery() {
  // Countdown only uses the gap between serverNow and expiresAt, so a fixed clock is enough.
  const now = SAMPLE_NOW;
  const [zoneId, setZoneId] = useState<string>();
  const [qty, setQty] = useState(2);
  const [selected, setSelected] = useState<string[]>([SAMPLE_SEATS[0]!.id]);
  const [method, setMethod] = useState<PaymentMethod | null>('promptpay');
  const [toasts, setToasts] = useState<ToastTone[]>(TONES.map((t) => t.tone));
  const [sheet, setSheet] = useState(false);
  const hold = sampleHold(now, 10 * 60_000);

  return (
    <>
      <Section title="EventCard">
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <li className="flex">
            <EventCard event={SAMPLE_EVENT} />
          </li>
        </ul>
      </Section>

      <Section title="ZoneMap + QtyPicker">
        <div className="grid gap-6 md:grid-cols-2">
          <ZoneMap zones={SAMPLE_ZONES} selectedId={zoneId} onSelect={setZoneId} />
          <QtyPicker value={qty} max={SAMPLE_ZONES[1]!.availableSeats} onChange={setQty} />
        </div>
      </Section>

      <Section title="SeatButton + SeatMap">
        <div
          className="flex flex-wrap gap-2"
          style={{ '--zone': 'rgb(225 29 99)' } as React.CSSProperties}
        >
          <SeatButton rowLabel="A" number={1} status="available" selected={false} onClick={noop} />
          <SeatButton rowLabel="A" number={2} status="available" selected onClick={noop} />
          <SeatButton rowLabel="A" number={3} status="held" selected={false} onClick={noop} />
          <SeatButton rowLabel="A" number={4} status="booked" selected={false} onClick={noop} />
        </div>
        <SeatMap
          seats={SAMPLE_SEATS}
          qty={qty}
          selected={selected}
          zoneColor={SAMPLE_ZONES[0]!.color}
          onToggle={(id) =>
            setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
          }
        />
      </Section>

      <Section title="Countdown">
        <div className="grid gap-4 md:grid-cols-2">
          <Countdown expiresAt={hold.expiresAt} serverNow={hold.serverNow} onExpire={noop} />
          <Countdown
            expiresAt={new Date(now + 45_000).toISOString()}
            serverNow={new Date(now).toISOString()}
            onExpire={noop}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Countdown
            variant="pill"
            expiresAt={hold.expiresAt}
            serverNow={hold.serverNow}
            onExpire={noop}
          />
          <Countdown
            variant="pill"
            expiresAt={new Date(now + 45_000).toISOString()}
            serverNow={new Date(now).toISOString()}
            onExpire={noop}
          />
          <Countdown
            variant="pill"
            expiresAt={hold.serverNow}
            serverNow={hold.serverNow}
            onExpire={noop}
          />
        </div>
      </Section>

      <Section title="OrderSummary + MockBanner">
        <div className="grid gap-4 md:grid-cols-2">
          <OrderSummary hold={hold} />
          <div className="flex flex-col gap-4">
            <MockBanner />
            <OrderSummary hold={hold}>
              <p className="text-sm text-text-muted">สมชาย ใจดี · so***@example.com · 08*****678</p>
            </OrderSummary>
          </div>
        </div>
      </Section>

      <Section title="PaymentMethodPicker">
        <div className="max-w-[640px]">
          <PaymentMethodPicker value={method} onChange={setMethod} />
        </div>
      </Section>

      <Section title="TicketQr">
        <div className="flex flex-wrap items-end gap-4">
          <TicketQr value="/bookings/OMG-K7Q2MX" label="QR ตัวอย่าง (w-56)" className="w-56" />
          <TicketQr value="MOCK-PROMPTPAY-SAMPLE" label="QR ตัวอย่าง (w-40)" className="w-40" />
        </div>
      </Section>

      <Section title="StickyBar">
        <div className="grid gap-4">
          <StickyFrame label='width="page" · เนื้อหากว้างสุด 1440px'>
            <StickyBar>
              <div className="flex flex-col">
                <span className="text-sm text-text-muted">GOLD · 2 ใบ</span>
                <span className="text-h2 font-semibold tabular-nums">{formatSatang(900_000)}</span>
              </div>
              <Button>เลือกที่นั่ง</Button>
            </StickyBar>
          </StickyFrame>
          <StickyFrame label='width="narrow" · เนื้อหากว้างสุด 640px (หน้า 4, 4b)'>
            <StickyBar width="narrow">
              <span className="text-h2 font-semibold tabular-nums">{formatSatang(1_300_000)}</span>
              <Button className="enabled:shadow-glow">ถัดไป: ชำระเงิน</Button>
            </StickyBar>
          </StickyFrame>
        </div>
      </Section>

      <Section title="Skeleton">
        <div className="grid gap-4 md:grid-cols-2">
          <Frame label="Skeleton · SkeletonText (สูงเท่าบรรทัดจริงของ text class)" className="p-4">
            <div className="flex flex-col gap-2">
              <Skeleton className="aspect-[16/9] max-w-xs rounded-control" />
              <SkeletonText className="text-display" bar="w-2/3" />
              <SkeletonText className="text-h1" bar="w-1/2" />
              <SkeletonText className="text-h2" bar="w-3/4" />
              <SkeletonText bar="w-full" />
              <SkeletonText className="text-sm" bar="w-1/3" />
            </div>
          </Frame>
          <Frame label="OrderSummarySkeleton" className="p-4">
            <OrderSummarySkeleton />
          </Frame>
          <StickyFrame label="StickyBarSkeleton · มีราคา">
            <StickyBarSkeleton />
          </StickyFrame>
          <StickyFrame label="StickyBarSkeleton · price={false}, narrow">
            <StickyBarSkeleton price={false} width="narrow" />
          </StickyFrame>
        </div>
      </Section>

      <Section title="Toast">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setToasts(TONES.map((t) => t.tone))}>
            แสดง toast อีกครั้ง
          </Button>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {TONES.map(({ tone, message }) => (
            <Frame key={tone} label={`tone="${tone}"`} className="h-20">
              {toasts.includes(tone) && (
                <Toast
                  tone={tone}
                  message={message}
                  onClose={() => setToasts((t) => t.filter((x) => x !== tone))}
                />
              )}
            </Frame>
          ))}
        </div>
      </Section>

      <Section title="ExpiredSheet">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setSheet((s) => !s)}>
            {sheet ? 'ปิด sheet' : 'เปิด sheet'}
          </Button>
        </div>
        <Frame label="ทับทั้งหน้าจอจริง (ในนี้ทับแค่กล่อง)" className="h-80">
          {sheet && <ExpiredSheet href="/dev/ui" />}
        </Frame>
      </Section>
    </>
  );
}
