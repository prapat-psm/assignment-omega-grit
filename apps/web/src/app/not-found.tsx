import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-h1 font-semibold">ไม่พบหน้าที่ต้องการ</h1>
      <p className="text-text-muted">งานนี้อาจถูกลบไปแล้ว หรือลิงก์ไม่ถูกต้อง</p>
      <Link
        href="/"
        className="inline-flex min-h-12 items-center rounded-control bg-surface-2 px-5 font-semibold text-text hover:bg-border"
      >
        กลับหน้าแรก
      </Link>
    </main>
  );
}
