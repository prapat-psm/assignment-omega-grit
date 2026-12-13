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
});
