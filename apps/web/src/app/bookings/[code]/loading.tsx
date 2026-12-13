/** Skeleton for screen 5 while the booking loads: success header and the ticket. */
export default function BookingLoading() {
  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-4 px-4 py-6">
      <div role="status" aria-label="กำลังโหลด" aria-busy="true" className="contents">
        <div data-skeleton className="flex flex-col items-center gap-2">
          <div className="size-14 rounded-full bg-surface-2 motion-safe:animate-pulse" />
          <div className="h-8 w-40 rounded-seat bg-surface-2" />
        </div>
        <div
          data-skeleton
          className="flex flex-col items-center gap-4 rounded-card border border-border bg-surface p-4 motion-safe:animate-pulse"
        >
          <div className="h-5 w-3/4 self-start rounded-seat bg-surface-2" />
          <div className="h-4 w-1/2 self-start rounded-seat bg-surface-2" />
          <div className="aspect-square w-56 rounded-control bg-surface-2" />
          <div className="h-7 w-40 rounded-seat bg-surface-2" />
        </div>
      </div>
    </main>
  );
}
