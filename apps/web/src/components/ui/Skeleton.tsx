import clsx from 'clsx';

/** Grey pulsing block that holds the space of content still loading (DESIGN.md §7). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx('bg-surface-2 motion-safe:animate-pulse', className)} />;
}
