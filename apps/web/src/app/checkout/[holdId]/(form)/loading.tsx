import { OrderSummarySkeleton } from '@/components/OrderSummarySkeleton';
import { StickyBarSkeleton } from '@/components/StickyBarSkeleton';
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';

const FIELDS = ['ชื่อ-นามสกุล', 'อีเมล', 'เบอร์โทรศัพท์'];

/** Screen 4 skeleton: title, timer card, summary, "change seats", the 3 fields, sticky bar. */
export default function CheckoutLoading() {
  return (
    <div role="status" aria-label="กำลังโหลด" aria-busy="true" className="contents">
      <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-4 px-4 py-3">
        <h1 className="text-h1 font-semibold">ข้อมูลผู้จอง</h1>
        <div
          data-skeleton="timer"
          className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <SkeletonText className="text-sm" bar="w-32" />
            <SkeletonText className="text-display" bar="w-20" />
          </div>
          <Skeleton className="h-1 rounded-full" />
        </div>
        <OrderSummarySkeleton />
        <Skeleton className="h-11 w-20 rounded-seat" />
        <div data-skeleton="form" className="flex flex-col gap-4">
          {FIELDS.map((label) => (
            <div key={label} className="flex flex-col gap-1.5">
              <p className="text-sm text-text-muted">{label}</p>
              <Skeleton className="h-12 rounded-control border border-border" />
            </div>
          ))}
        </div>
      </main>
      <StickyBarSkeleton width="narrow" />
    </div>
  );
}
