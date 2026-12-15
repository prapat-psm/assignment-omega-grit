'use client';

import { formatSatang, type ZoneWithAvailability } from '@omega/shared';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { QtyPicker } from '@/components/QtyPicker';
import { StickyBar } from '@/components/StickyBar';
import { Button } from '@/components/ui/Button';
import { ZoneMap } from '@/components/ZoneMap';

type Props = { slug: string; zones: ZoneWithAvailability[]; children?: ReactNode };

/** Pick a zone and a ticket count, then go to that zone's seat map. `children` opens <main>. */
export function ZoneStep({ slug, zones, children }: Props) {
  const [zoneId, setZoneId] = useState<string>();
  const [qty, setQty] = useState(1);
  const zone = zones.find((z) => z.id === zoneId);
  const allSoldOut = zones.every((z) => z.availableSeats === 0);

  function selectZone(id: string) {
    const next = zones.find((z) => z.id === id);
    setZoneId(id);
    // A smaller zone can't hold the count picked for the last one.
    if (next) setQty((q) => Math.min(q, next.availableSeats));
  }

  return (
    <>
      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-6 px-4 py-4">
        {children}
        <section aria-labelledby="zone-heading" className="flex flex-col gap-4">
          <h2 id="zone-heading" className="text-h2 font-semibold">
            เลือกโซน
          </h2>
          {allSoldOut && <p className="text-text-muted">บัตรงานนี้ขายหมดทุกโซนแล้ว</p>}
          <ZoneMap zones={zones} selectedId={zoneId} onSelect={selectZone} />
        </section>
        <section aria-labelledby="qty-heading" className="flex flex-col gap-3 pb-6">
          <h2 id="qty-heading" className="text-h2 font-semibold">
            จำนวนบัตร
          </h2>
          <QtyPicker value={qty} max={zone?.availableSeats ?? Infinity} onChange={setQty} />
        </section>
      </main>
      <StickyBar>
        {zone ? (
          <div className="flex flex-col">
            <span className="text-sm text-text-muted">
              {zone.name} · {qty} ใบ
            </span>
            <span className="text-h2 font-semibold tabular-nums">
              {formatSatang(zone.priceSatang * qty)}
            </span>
          </div>
        ) : (
          <span className="text-sm text-text-muted">เลือกโซนก่อน</span>
        )}
        {zone ? (
          <Link
            href={`/events/${slug}/zones/${zone.id}?qty=${qty}`}
            className="inline-flex min-h-12 items-center justify-center rounded-control bg-primary px-5 font-semibold text-primary-fg shadow-glow hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            เลือกที่นั่ง
          </Link>
        ) : (
          <Button disabled>เลือกที่นั่ง</Button>
        )}
      </StickyBar>
    </>
  );
}
