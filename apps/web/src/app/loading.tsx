/** Skeleton shown while a page's server data loads (event list = 3 cards). */
export default function Loading() {
  return (
    <main
      role="status"
      aria-label="กำลังโหลด"
      aria-busy="true"
      className="mx-auto grid w-full max-w-[1120px] gap-4 px-4 py-6 md:grid-cols-2 lg:grid-cols-3"
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          data-skeleton
          className="overflow-hidden rounded-card border border-border bg-surface motion-safe:animate-pulse"
        >
          <div className="aspect-[16/9] bg-surface-2" />
          <div className="flex flex-col gap-2 p-4">
            <div className="h-5 w-3/4 rounded-seat bg-surface-2" />
            <div className="h-4 w-1/2 rounded-seat bg-surface-2" />
            <div className="h-4 w-1/3 rounded-seat bg-surface-2" />
          </div>
        </div>
      ))}
    </main>
  );
}
