import { StickyBarSkeleton } from '@/components/StickyBarSkeleton';
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';
import { ZONE_WIDTHS } from '@/lib/zone-layout';

/** Screen 2 skeleton (frame 2c): poster, info chips, zone map, ticket count, sticky bar. */
export default function EventLoading() {
  return (
    <div role="status" aria-label="กำลังโหลด" aria-busy="true" className="contents">
      {/* Same box as the cover: edge to edge, 16:9 up to 420px, title over its bottom edge. */}
      <div
        data-skeleton="poster"
        className="relative aspect-[16/9] max-h-[420px] w-full bg-surface-2 motion-safe:animate-pulse"
      >
        <div className="absolute inset-0 mx-auto max-w-[1440px]">
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 px-4 pb-4">
            {/* Lighter bars than the poster block, like SkeletonText rows (title, then artist). */}
            <div aria-hidden className="flex items-center text-h1 md:text-display">
              {'\u200b'}
              <span className="h-[0.75em] w-2/3 max-w-md rounded-seat bg-border" />
            </div>
            <div aria-hidden className="flex items-center">
              {'\u200b'}
              <span className="h-[0.75em] w-1/3 max-w-48 rounded-seat bg-border" />
            </div>
          </div>
        </div>
      </div>
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-4 py-4">
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-8.5 w-44 rounded-full" />
          <Skeleton className="h-8.5 w-60 rounded-full" />
        </div>
        {/* Description: two lines on a phone, one from md up (length of the real text varies). */}
        <div>
          <SkeletonText bar="w-full" />
          <SkeletonText className="md:hidden" bar="w-2/3" />
        </div>
        <section className="flex flex-col gap-4">
          <h2 className="text-h2 font-semibold">เลือกโซน</h2>
          <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-3">
            <Skeleton className="mb-2 h-12 w-4/5 rounded-control md:h-14" />
            {/* Same padding and two text lines as a ZoneMap button, so each block is as tall. */}
            {ZONE_WIDTHS.map((w) => (
              <div
                key={w}
                data-skeleton="zone"
                className={`${w} flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-control border-2 border-border px-3 py-2`}
              >
                <SkeletonText className="w-full justify-center" bar="w-16" />
                <SkeletonText className="w-full justify-center text-sm" bar="w-32" />
              </div>
            ))}
          </div>
        </section>
        <section className="flex flex-col gap-3 pb-6">
          <h2 className="text-h2 font-semibold">จำนวนบัตร</h2>
          <div data-skeleton="qty" className="flex flex-col gap-2">
            <Skeleton className="h-12 w-44 rounded-control" />
            <SkeletonText className="text-sm" bar="w-36" />
          </div>
        </section>
      </main>
      <StickyBarSkeleton />
    </div>
  );
}
