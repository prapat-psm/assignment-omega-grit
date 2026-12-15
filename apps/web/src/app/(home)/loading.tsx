import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';

/** Screen 1 skeleton (frame 1a): same header, title and card grid as the page. */
export default function Loading() {
  return (
    <div role="status" aria-label="กำลังโหลด" aria-busy="true" className="contents">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center px-4">
          <span className="text-h2 font-bold tracking-tight">
            Omega <span className="text-primary">Live</span>
          </span>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-4 py-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-display font-bold">คอนเสิร์ตที่เปิดขาย</h1>
          <p className="text-text-muted">เลือกงานเพื่อจองที่นั่ง</p>
        </div>
        {/* Same box model as EventCard: poster, then title, artist, date, venue and price row. */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              data-skeleton
              className="flex flex-col overflow-hidden rounded-card border border-border bg-surface"
            >
              <Skeleton className="aspect-[16/9]" />
              <div className="flex flex-1 flex-col gap-1.5 p-4">
                <SkeletonText className="text-h2" bar="w-3/4" />
                <SkeletonText className="text-sm" bar="w-1/3" />
                <SkeletonText className="mt-1 text-sm" bar="w-1/2" />
                <SkeletonText className="text-sm" bar="w-2/3" />
                <div className="mt-auto flex items-center justify-between pt-3">
                  <SkeletonText className="text-base" bar="w-24" />
                  <Skeleton className="h-11 w-20 rounded-full" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
