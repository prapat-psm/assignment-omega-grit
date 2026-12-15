import { MockBanner } from '@/components/MockBanner';
import { StickyBarSkeleton } from '@/components/StickyBarSkeleton';
import { Skeleton } from '@/components/ui/Skeleton';

/** Screen 4b skeleton: title + timer pill, mock banner, order summary, 3 payment methods. */
export default function PaymentLoading() {
  return (
    <div role="status" aria-label="กำลังโหลด" aria-busy="true" className="contents">
      <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-4 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-h1 font-semibold">ชำระเงิน</h1>
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
        <MockBanner />
        <div
          data-skeleton="summary"
          className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
        >
          <Skeleton className="h-7 w-3/4 rounded-seat" />
          <Skeleton className="h-7 w-28 rounded-full" />
          <Skeleton className="h-10 w-5/6 rounded-seat" />
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <Skeleton className="h-4 w-full rounded-seat" />
            <Skeleton className="h-4 w-full rounded-seat" />
            <Skeleton className="h-6 w-full rounded-seat" />
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="mb-3 text-h2 font-semibold">เลือกวิธีชำระเงิน</h2>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              data-skeleton="method"
              className="flex min-h-14 items-center gap-3 rounded-card border-2 border-border bg-surface p-4"
            >
              <Skeleton className="size-5 rounded-full" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-6 w-28 rounded-seat" />
                <Skeleton className="h-4 w-40 rounded-seat" />
              </div>
            </div>
          ))}
        </div>
      </main>
      <StickyBarSkeleton price={false} width="narrow" />
    </div>
  );
}
