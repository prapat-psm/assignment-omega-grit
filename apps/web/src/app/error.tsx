'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';

type Props = {
  error: unknown;
  /** Next 16: re-fetches and re-renders the segment (preferred over reset). */
  retry: () => void;
  reset: () => void;
};

/**
 * Fallback for API 5xx / network failures while rendering a page.
 * Shows a human message only; the real error goes to the console (digest matches server logs).
 */
export default function ErrorPage({ error, retry }: Props) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-h1 font-semibold">โหลดข้อมูลไม่สำเร็จ</h1>
      <p className="text-text-muted">อาจเป็นที่อินเทอร์เน็ตหรือเซิร์ฟเวอร์ ลองใหม่อีกครั้งได้เลย</p>
      <Button onClick={() => retry()}>ลองใหม่</Button>
    </main>
  );
}
