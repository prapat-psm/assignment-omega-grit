'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import './globals.css';

type Props = { error: unknown; retry: () => void; reset: () => void };

/**
 * Last-resort fallback when the root layout itself fails.
 * It replaces the layout, so it brings its own <html>, <body> and styles.
 */
export default function GlobalError({ error, retry }: Props) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="th">
      <body className="flex min-h-full flex-col">
        <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
          <h1 className="text-h1 font-semibold">โหลดข้อมูลไม่สำเร็จ</h1>
          <p className="text-text-muted">อาจเป็นที่อินเทอร์เน็ตหรือเซิร์ฟเวอร์ ลองใหม่อีกครั้งได้เลย</p>
          <Button onClick={() => retry()}>ลองใหม่</Button>
        </main>
      </body>
    </html>
  );
}
