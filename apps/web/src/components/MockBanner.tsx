/** DESIGN.md §4: always on screens 4b and 5. Never remove: no money moves in this app. */
export function MockBanner() {
  return (
    <p
      role="note"
      className="flex items-center gap-2 rounded-control border border-warning/40 bg-warning/10 px-4 py-2 text-sm text-text"
    >
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="size-4 shrink-0 text-warning"
        fill="none"
        stroke="currentColor"
      >
        <circle cx="8" cy="8" r="6.5" strokeWidth="1.5" />
        <path d="M8 4.5v4M8 11v.5" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      โหมดจำลอง · ไม่มีการตัดเงินจริง
    </p>
  );
}
