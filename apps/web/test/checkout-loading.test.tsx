import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import BookingLoading from '@/app/bookings/[code]/loading';
import CheckoutLoading from '@/app/checkout/[holdId]/(form)/loading';

describe('loading skeletons for screens 4, 4b and 5', () => {
  it('checkout: timer, summary and form placeholders, not the event-card skeleton', () => {
    render(<CheckoutLoading />);
    const status = screen.getByRole('status', { name: 'กำลังโหลด' });
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status.querySelectorAll('[data-skeleton]')).toHaveLength(3);
  });

  it('e-ticket: header and ticket placeholders', () => {
    render(<BookingLoading />);
    const status = screen.getByRole('status', { name: 'กำลังโหลด' });
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status.querySelectorAll('[data-skeleton]')).toHaveLength(2);
  });
});
