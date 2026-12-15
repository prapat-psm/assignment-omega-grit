import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Stage } from '@/components/Stage';

describe('Stage', () => {
  it('is a decorative STAGE label with the lit look, sized per map', () => {
    const { container, rerender } = render(<Stage size="zones" />);
    const bar = container.firstElementChild;
    expect(bar).toHaveAttribute('aria-hidden', 'true');
    expect(bar).toHaveTextContent('STAGE');
    expect(bar).toHaveClass(
      'border-t-4',
      'border-text',
      'text-text',
      'font-bold',
      'h-12',
      'md:h-14',
    );
    rerender(<Stage size="seats" />);
    expect(container.firstElementChild).toHaveClass('h-8', 'w-full');
  });
});
