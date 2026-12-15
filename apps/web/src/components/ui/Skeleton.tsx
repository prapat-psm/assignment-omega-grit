import clsx from 'clsx';

/** Grey pulsing block that holds the space of content still loading (DESIGN.md §7). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx('bg-surface-2 motion-safe:animate-pulse', className)} />;
}

/**
 * One line of text still loading. `className` takes the real text's classes (`text-h2`,
 * `text-sm`...): an invisible character gives the row the same line height as the real text,
 * so the row is exactly as tall as the line it stands in for. `bar` sets the grey bar's width.
 */
export function SkeletonText({ className, bar }: { className?: string; bar: string }) {
  return (
    <div aria-hidden className={clsx('flex items-center', className)}>
      {'\u200b'}
      <span
        className={clsx('h-[0.75em] rounded-seat bg-surface-2 motion-safe:animate-pulse', bar)}
      />
    </div>
  );
}
