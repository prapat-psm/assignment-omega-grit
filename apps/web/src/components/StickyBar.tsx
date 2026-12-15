import { clsx } from 'clsx';
import type { ReactNode } from 'react';

/** Inner width of the bar: the same max container as the page's <main> above it. */
const WIDTHS = { page: 'max-w-[1440px]', narrow: 'max-w-[640px]' } as const;

type Props = { children: ReactNode; width?: keyof typeof WIDTHS };

/**
 * Bottom bar that holds the page's one main CTA (DESIGN.md §4, §6: 72px + safe area).
 * Render it after <main>, not inside: the background runs edge to edge, the content keeps the
 * page's max width, and it sticks to the bottom of the screen (or the page, when that is shorter).
 */
export function StickyBar({ children, width = 'page' }: Props) {
  return (
    <footer className="sticky bottom-0 z-10 w-full border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
      <div
        className={clsx(
          'mx-auto flex min-h-18 w-full items-center justify-between gap-4 px-4 py-3',
          WIDTHS[width],
        )}
      >
        {children}
      </div>
    </footer>
  );
}
