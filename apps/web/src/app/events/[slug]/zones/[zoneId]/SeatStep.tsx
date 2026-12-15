'use client';

import {
  formatSatang,
  type Hold,
  type Seat,
  type SeatChangeEvent,
  type ZoneWithAvailability,
} from '@omega/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { SeatMap } from '@/components/SeatMap';
import { StickyBar } from '@/components/StickyBar';
import { Toast, type ToastTone } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { useSeatStream } from '@/hooks/useSeatStream';
import { ApiClientError, clientApi } from '@/lib/api';

type Props = {
  slug: string;
  eventId: string;
  zone: ZoneWithAvailability;
  qty: number;
  initialSeats: Seat[];
  /** Top of <main>: the page header. */
  children?: ReactNode;
};

const TOAST_MS = 4_000;
const seatName = (s: Seat) => `${s.rowLabel}${s.number}`;
/** DESIGN.md §5 standard copy: `ที่นั่ง {seat} เพิ่งถูกจอง`. */
const takenMessage = (taken: Seat[]) => `ที่นั่ง ${taken.map(seatName).join(', ')} เพิ่งถูกจอง`;

/** Seat selection state: live seat map, sticky summary and the hold request. */
export function SeatStep({ slug, eventId, zone, qty, initialSeats, children }: Props) {
  const router = useRouter();
  const [seats, setSeats] = useState(initialSeats);
  const [selected, setSelected] = useState<string[]>([]);
  const [holding, setHolding] = useState(false);
  const [toast, setToast] = useState<{ tone: ToastTone; message: string }>();
  // Our own hold also comes back over the stream as `held`: that is not "someone took it".
  const holdingRef = useRef(false);

  // Next keeps this page alive (hidden) after router.push to checkout. "เปลี่ยนที่นั่ง" brings the
  // same instance back, so clear the in-flight hold state when the page is hidden.
  useLayoutEffect(
    () => () => {
      holdingRef.current = false;
      setHolding(false);
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  /** Drop picked seats that someone else just took, and say which ones. */
  function dropTaken(taken: Seat[]) {
    if (holdingRef.current) return;
    const lost = taken.filter((s) => s.status !== 'available' && selected.includes(s.id));
    if (lost.length === 0) return;
    setSelected((picked) => picked.filter((id) => !lost.some((s) => s.id === id)));
    setToast({ tone: 'danger', message: takenMessage(lost) });
  }

  async function refetch() {
    try {
      const fresh = await clientApi.get<Seat[]>(
        `/events/${encodeURIComponent(slug)}/zones/${encodeURIComponent(zone.id)}/seats`,
      );
      setSeats(fresh);
      dropTaken(fresh);
    } catch (err) {
      // Demo data was reset: this zone id is gone, start again from the event page.
      if (err instanceof ApiClientError && err.status === 404) router.replace(`/events/${slug}`);
      // Anything else: keep the seats we have; the next poll or stream event tries again.
    }
  }

  function onChange(change: SeatChangeEvent) {
    if (change.eventId !== eventId) return;
    const changed = new Set(change.seatIds);
    // Functional update: two changes in one tick must not overwrite each other.
    setSeats((all) => all.map((s) => (changed.has(s.id) ? { ...s, status: change.status } : s)));
    dropTaken(seats.filter((s) => changed.has(s.id)).map((s) => ({ ...s, status: change.status })));
  }

  const { live } = useSeatStream(slug, onChange, () => void refetch());

  async function confirm() {
    // Taps faster than React re-renders the disabled button still land here: send one POST only.
    if (holdingRef.current) return;
    setHolding(true);
    holdingRef.current = true;
    try {
      const hold = await clientApi.post<Hold>('/holds', {
        eventId,
        zoneId: zone.id,
        seatIds: selected,
      });
      router.push(`/checkout/${hold.holdId}`);
    } catch (err) {
      holdingRef.current = false;
      setHolding(false);
      if (err instanceof ApiClientError && err.code === 'SEATS_UNAVAILABLE') {
        await refetch();
        return;
      }
      setToast({ tone: 'danger', message: 'ระบบขัดข้อง ลองใหม่อีกครั้ง' });
    }
  }

  const picked = seats.filter((s) => selected.includes(s.id));
  const ready = selected.length === qty;

  return (
    <>
      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-4 px-4 py-3">
        {children}
        {toast && (
          <Toast tone={toast.tone} message={toast.message} onClose={() => setToast(undefined)} />
        )}
        <p className="flex items-center gap-2 self-start rounded-full border border-border bg-surface px-3 py-1 text-xs text-text-muted">
          <span
            aria-hidden
            className={live ? 'size-2 rounded-full bg-success' : 'size-2 rounded-full bg-warning'}
          />
          {live ? 'อัปเดตสด' : 'อัปเดตทุก 5 วินาที'}
        </p>
        <SeatMap
          seats={seats}
          qty={qty}
          selected={selected}
          zoneColor={zone.color}
          onToggle={(id) =>
            setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
          }
        />
      </main>
      <StickyBar>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm text-text-muted">
            เลือกแล้ว {selected.length}/{qty}
            {picked.length > 0 && ` · ${picked.map(seatName).join(', ')}`}
          </span>
          <span className="text-h2 font-semibold tabular-nums">
            {formatSatang(zone.priceSatang * qty)}
          </span>
        </div>
        <Button disabled={!ready} loading={holding} onClick={() => void confirm()}>
          {holding ? 'กำลังล็อกที่นั่ง…' : `ยืนยัน ${qty} ที่นั่ง`}
        </Button>
      </StickyBar>
    </>
  );
}
