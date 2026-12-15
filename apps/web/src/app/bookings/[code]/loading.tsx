import { MockBanner } from '@/components/MockBanner';
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';

/** Screen 5 skeleton: success header, mock banner, the ticket (info, tear line, QR, details), home button. */
export default function BookingLoading() {
  return (
    <div role="status" aria-label="กำลังโหลด" aria-busy="true" className="contents">
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-4 px-4 py-6">
        <div data-skeleton="header" className="flex flex-col items-center gap-2">
          <Skeleton className="size-14 rounded-full" />
          <SkeletonText className="w-full justify-center text-display" bar="w-36" />
          <SkeletonText className="w-full justify-center text-sm" bar="w-60" />
        </div>
        <MockBanner />
        <div
          data-skeleton="ticket"
          className="overflow-hidden rounded-card border border-border bg-surface"
        >
          <div className="flex flex-col gap-1 p-4">
            <SkeletonText className="text-h2" bar="w-3/4" />
            <SkeletonText className="text-sm" bar="w-1/3" />
            <SkeletonText className="text-sm" bar="w-1/2" />
            <SkeletonText className="text-sm" bar="w-2/3" />
          </div>
          <div aria-hidden className="relative h-6">
            <span className="absolute top-0 -left-3 size-6 rounded-full border border-border bg-bg" />
            <span className="absolute top-1/2 right-4 left-4 border-t-2 border-dashed border-border" />
            <span className="absolute top-0 -right-3 size-6 rounded-full border border-border bg-bg" />
          </div>
          <div className="flex flex-col items-center gap-4 p-4">
            <Skeleton className="aspect-square w-56 rounded-control" />
            <div className="flex flex-col items-center gap-1">
              <SkeletonText className="text-xs" bar="w-16" />
              <SkeletonText className="font-mono text-h1" bar="w-40" />
            </div>
            <div className="grid w-full grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {['โซน', 'ที่นั่ง', 'ชื่อ', 'อีเมล', 'เบอร์โทร', 'ยอดรวม'].map((label) => (
                <div key={label} className="contents">
                  <span className="text-text-muted">{label}</span>
                  <SkeletonText className="justify-end" bar="w-24" />
                </div>
              ))}
            </div>
            <SkeletonText className="text-sm" bar="w-48" />
          </div>
        </div>
        <Skeleton className="h-12 rounded-control" />
      </main>
    </div>
  );
}
