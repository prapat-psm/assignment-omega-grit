import Link from 'next/link';

// Placeholder until the event list (Task 7 pages) lands.
export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-display font-bold">Omega Concert</h1>
      <p className="text-text-muted">หน้ารายการงานกำลังมา ดู design system ก่อนได้ที่</p>
      <Link
        href="/dev/ui"
        className="font-semibold text-text underline decoration-primary decoration-2 underline-offset-4"
      >
        /dev/ui
      </Link>
    </main>
  );
}
