'use client';

import Link from 'next/link';
import { useEffect, useId, useRef } from 'react';

/**
 * DESIGN.md §7 "410 หมดเวลา": bottom sheet over the page. The seats are already free for
 * others, so the only way forward is to pick seats again.
 */
export function ExpiredSheet({ href }: { href: string }) {
  const titleId = useId();
  const back = useRef<HTMLAnchorElement>(null);
  useEffect(() => back.current?.focus(), []);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-bg/80 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex w-full max-w-md flex-col gap-3 rounded-t-sheet border border-border bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center sm:rounded-sheet"
      >
        <h2 id={titleId} className="text-h1 font-semibold">
          หมดเวลาจองที่นั่ง
        </h2>
        <p className="text-text-muted">ที่นั่งที่ล็อกไว้ถูกปล่อยให้คนอื่นจองแล้ว เลือกที่นั่งใหม่ได้เลย</p>
        <Link
          ref={back}
          href={href}
          className="mt-2 inline-flex min-h-12 items-center justify-center rounded-control bg-primary px-5 font-semibold text-primary-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          เลือกที่นั่งใหม่
        </Link>
      </div>
    </div>
  );
}
