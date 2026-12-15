import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StickyBarSkeleton } from '@/components/StickyBarSkeleton';
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';

describe('Skeleton', () => {
  it('is a hidden pulsing block that keeps the size it is given', () => {
    const { container } = render(<Skeleton className="h-5 w-24" />);
    const bone = container.firstElementChild;
    expect(bone).toHaveAttribute('aria-hidden', 'true');
    expect(bone).toHaveClass('h-5', 'w-24', 'bg-surface-2', 'motion-safe:animate-pulse');
  });
});

describe('SkeletonText', () => {
  it('takes the text classes on the row (same line height) and the width on the bar', () => {
    const { container } = render(<SkeletonText className="text-h2" bar="w-24" />);
    const row = container.firstElementChild;
    expect(row).toHaveAttribute('aria-hidden', 'true');
    expect(row).toHaveClass('text-h2');
    // An invisible character gives the row a real line box.
    expect(row?.textContent).toBe('\u200b');
    expect(row?.firstElementChild).toHaveClass('w-24', 'bg-surface-2');
  });
});

describe('StickyBarSkeleton', () => {
  it('shows price and CTA blocks by default', () => {
    const { container } = render(<StickyBarSkeleton />);
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(3);
  });

  it('shows only a full-width CTA block when there is no price (screen 4b)', () => {
    const { container } = render(<StickyBarSkeleton price={false} />);
    const bones = container.querySelectorAll('[aria-hidden="true"]');
    expect(bones).toHaveLength(1);
    expect(bones[0]).toHaveClass('w-full');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
