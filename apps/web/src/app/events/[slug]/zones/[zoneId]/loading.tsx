import { StickyBarSkeleton } from '@/components/StickyBarSkeleton';
import { Skeleton } from '@/components/ui/Skeleton';

const ROWS = 6;
const SEATS_PER_ROW = 10;

/** Screen 3 skeleton (frame 3c): header, live pill, seat map with stage, sticky bar. */
export default function SeatLoading() {
  return (
    <div role="status" aria-label="กำลังโหลด" aria-busy="true" className="contents">
      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-4 px-4 py-3">
        <div data-skeleton="header" className="flex items-center gap-3">
          <Skeleton className="size-11 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-7 w-48 rounded-seat" />
            <Skeleton className="h-4 w-56 max-w-full rounded-seat" />
          </div>
        </div>
        <Skeleton className="h-6 w-24 rounded-full" />
        <div
          data-skeleton="seat-map"
          className="overflow-hidden rounded-card border border-border bg-surface p-4"
        >
          <div className="mx-auto flex w-max min-w-full flex-col items-center gap-1.5">
            <Skeleton className="mb-3 h-6 w-full rounded-control" />
            {Array.from({ length: ROWS }, (_, r) => (
              <div key={r} data-skeleton="seat-row" className="flex items-center gap-1.5">
                <span className="w-5" />
                {Array.from({ length: SEATS_PER_ROW }, (_, s) => (
                  <Skeleton key={s} className="size-8 shrink-0 rounded-seat" />
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-8 w-24 rounded-seat" />
          ))}
        </div>
        <StickyBarSkeleton />
      </main>
    </div>
  );
}
