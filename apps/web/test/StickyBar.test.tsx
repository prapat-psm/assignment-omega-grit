import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StickyBar } from '@/components/StickyBar';

describe('StickyBar', () => {
  it('renders its children', () => {
    render(
      <StickyBar>
        <button type="button">เลือกที่นั่ง</button>
      </StickyBar>,
    );
    expect(screen.getByRole('button', { name: 'เลือกที่นั่ง' })).toBeInTheDocument();
  });

  it('is a full-width footer whose content keeps the page max width', () => {
    render(<StickyBar>x</StickyBar>);
    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveClass('sticky', 'bottom-0', 'w-full');
    expect(footer.firstElementChild).toHaveClass('mx-auto', 'max-w-[1440px]');
  });

  it('matches the narrow checkout container when asked', () => {
    render(<StickyBar width="narrow">x</StickyBar>);
    expect(screen.getByRole('contentinfo').firstElementChild).toHaveClass('max-w-[640px]');
  });
});
