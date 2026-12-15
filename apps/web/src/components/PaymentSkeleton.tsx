import { MockBanner } from '@/components/MockBanner';
import { OrderSummarySkeleton } from '@/components/OrderSummarySkeleton';
import { StickyBarSkeleton } from '@/components/StickyBarSkeleton';
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';

/**
 * Screen 4b while it loads: title + timer pill, mock banner, summary with the contact line,
 * 3 payment methods, sticky pay button. Used by loading.tsx and by PaymentStep until it has
 * read the contact from the browser, so the page goes skeleton ➝ content in one step.
 */
export function PaymentSkeleton() {
  return (
    <div role="status" aria-label="กำลังโหลด" aria-busy="true" className="contents">
      <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-4 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-h1 font-semibold">ชำระเงิน</h1>
          <Skeleton className="h-7.5 w-21.5 rounded-full" />
        </div>
        <MockBanner />
        <OrderSummarySkeleton>
          {/* Contact line: wraps to two lines on a phone, one from sm up. */}
          <div className="flex items-start justify-between gap-3 text-sm">
            <div className="flex-1">
              <SkeletonText bar="w-full" />
              <SkeletonText className="sm:hidden" bar="w-1/2" />
            </div>
            <span className="shrink-0 text-primary">แก้ไข</span>
          </div>
        </OrderSummarySkeleton>
        <div className="flex flex-col gap-3">
          <h2 className="text-h2 font-semibold">เลือกวิธีชำระเงิน</h2>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              data-skeleton="method"
              className="flex min-h-14 items-center gap-3 rounded-card border-2 border-border bg-surface p-4"
            >
              <Skeleton className="size-5 rounded-full" />
              <div className="flex flex-col">
                <SkeletonText bar="w-28" />
                <SkeletonText className="text-sm" bar="w-40" />
              </div>
            </div>
          ))}
        </div>
      </main>
      <StickyBarSkeleton price={false} width="narrow" />
    </div>
  );
}
