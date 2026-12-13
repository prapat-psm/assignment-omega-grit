/** Skeleton for screens 4 and 4b while the hold loads: timer, summary, form. */
export default function CheckoutLoading() {
  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-4 px-4 py-3">
      <div role="status" aria-label="กำลังโหลด" aria-busy="true" className="contents">
        <div className="h-7 w-40 rounded-seat bg-surface-2 motion-safe:animate-pulse" />
        <div
          data-skeleton
          className="h-24 rounded-card border border-border bg-surface motion-safe:animate-pulse"
        />
        <div
          data-skeleton
          className="h-44 rounded-card border border-border bg-surface motion-safe:animate-pulse"
        />
        <div data-skeleton className="flex flex-col gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <div className="h-4 w-24 rounded-seat bg-surface-2" />
              <div className="h-12 rounded-control bg-surface-2 motion-safe:animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
