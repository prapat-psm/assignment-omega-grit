import type { ComponentProps } from 'react';
import { StickyBar } from '@/components/StickyBar';
import { Skeleton } from '@/components/ui/Skeleton';

/** StickyBar with grey price + CTA blocks, so the bar never jumps in when the page loads. */
export function StickyBarSkeleton({
  price = true,
  width,
}: {
  price?: boolean;
  width?: ComponentProps<typeof StickyBar>['width'];
}) {
  return (
    <StickyBar width={width}>
      <div data-skeleton="sticky" className="flex flex-1 items-center justify-between gap-4">
        {price && (
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-24 rounded-seat" />
            <Skeleton className="h-6 w-20 rounded-seat" />
          </div>
        )}
        <Skeleton className={price ? 'h-12 w-32 rounded-control' : 'h-12 w-full rounded-control'} />
      </div>
    </StickyBar>
  );
}
