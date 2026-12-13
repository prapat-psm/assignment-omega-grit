import { formatSatang, type Hold } from '@omega/shared';
import type { ReactNode } from 'react';
import { seatList } from '@/lib/checkout';

/** Screens 4 and 4b: what is being bought. `children` adds rows (e.g. contact recap). */
export function OrderSummary({ hold, children }: { hold: Hold; children?: ReactNode }) {
  return (
    <section
      aria-label="สรุปรายการ"
      className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
    >
      <h2 className="text-h2 font-semibold">{hold.event.title}</h2>
      <div className="flex items-center gap-2">
        <span className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-semibold">
          {hold.zone.name}
        </span>
        <span className="font-semibold">{seatList(hold.seats)}</span>
      </div>
      {children}
      <dl className="flex flex-col gap-1 border-t border-border pt-3 text-sm">
        <div className="flex justify-between text-text-muted">
          <dt>ค่าบัตร</dt>
          <dd className="tabular-nums">
            {formatSatang(hold.zone.priceSatang)} × {hold.seats.length}
          </dd>
        </div>
        <div className="flex justify-between text-text-muted">
          <dt>ค่าธรรมเนียม</dt>
          <dd className="tabular-nums">{formatSatang(0)}</dd>
        </div>
        <div className="flex justify-between text-base font-semibold">
          <dt>รวม</dt>
          <dd className="tabular-nums">{formatSatang(hold.totalSatang)}</dd>
        </div>
      </dl>
    </section>
  );
}
