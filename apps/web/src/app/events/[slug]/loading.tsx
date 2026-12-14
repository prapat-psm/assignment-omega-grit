import { StickyBarSkeleton } from '@/components/StickyBarSkeleton';
import { Skeleton } from '@/components/ui/Skeleton';
import { ZONE_WIDTHS } from '@/components/ZoneMap';

/** Screen 2 skeleton (frame 2c): poster, info chips, zone map, ticket count, sticky bar. */
export default function EventLoading() {
  return (
    <div role="status" aria-label="กำลังโหลด" aria-busy="true" className="contents">
      <div
        data-skeleton="poster"
        className="mx-auto aspect-[16/9] max-h-[420px] w-full max-w-[1120px]"
      >
        <Skeleton className="size-full" />
      </div>
      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-6 px-4 py-4">
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-8.5 w-40 rounded-full" />
          <Skeleton className="h-8.5 w-56 rounded-full" />
        </div>
        <div className="flex flex-col">
          {['w-full', 'w-2/3'].map((w) => (
            <div key={w} className="flex h-6 items-center">
              <Skeleton className={`h-4 ${w} rounded-seat`} />
            </div>
          ))}
        </div>
        <section className="flex flex-col gap-4">
          <h2 className="text-h2 font-semibold">เลือกโซน</h2>
          <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-3">
            <Skeleton className="mb-2 h-10 w-4/5 rounded-control" />
            {ZONE_WIDTHS.map((w) => (
              <div key={w} data-skeleton="zone" className={`${w} min-h-16`}>
                <Skeleton className="h-16 w-full rounded-control" />
              </div>
            ))}
          </div>
        </section>
        <section className="flex flex-col gap-3 pb-6">
          <h2 className="text-h2 font-semibold">จำนวนบัตร</h2>
          <div data-skeleton="qty" className="flex flex-col gap-2">
            <Skeleton className="h-12 w-44 rounded-control" />
            <Skeleton className="h-4 w-36 rounded-seat" />
          </div>
        </section>
        <StickyBarSkeleton />
      </main>
    </div>
  );
}
