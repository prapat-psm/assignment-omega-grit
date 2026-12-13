import type { ReactNode } from 'react';

/** Bottom bar that holds the page's one main CTA (DESIGN.md §4, §6: 72px + safe area). */
export function StickyBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-auto border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex min-h-18 w-full items-center justify-between gap-4 px-4 py-3">
        {children}
      </div>
    </div>
  );
}
