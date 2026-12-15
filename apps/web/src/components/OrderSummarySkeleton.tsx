import type { ReactNode } from 'react';
import { SkeletonText } from '@/components/ui/Skeleton';

/** OrderSummary while the hold loads: same rows and line heights, labels are real text. */
export function OrderSummarySkeleton({ children }: { children?: ReactNode }) {
  return (
    <div
      data-skeleton="summary"
      className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
    >
      <SkeletonText className="text-h2" bar="w-3/4" />
      <SkeletonText bar="w-28" />
      {children}
      <dl className="flex flex-col gap-1 border-t border-border pt-3 text-sm">
        <div className="flex justify-between text-text-muted">
          <dt>ค่าบัตร</dt>
          <SkeletonText bar="w-20" />
        </div>
        <div className="flex justify-between text-text-muted">
          <dt>ค่าธรรมเนียม</dt>
          <SkeletonText bar="w-10" />
        </div>
        <div className="flex justify-between text-base font-semibold">
          <dt>รวม</dt>
          <SkeletonText bar="w-20" />
        </div>
      </dl>
    </div>
  );
}
