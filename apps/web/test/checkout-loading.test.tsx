import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import BookingLoading from '@/app/bookings/[code]/loading';
import CheckoutLoading from '@/app/checkout/[holdId]/(form)/loading';

describe('loading skeletons for screens 4, 4b and 5', () => {
  it('checkout: timer, summary and form placeholders, not the event-card skeleton', () => {
    render(<CheckoutLoading />);
    const status = screen.getByRole('status', { name: 'กำลังโหลด' });
    expect(status).toHaveAttribute('aria-busy', 'true');
    for (const part of ['timer', 'summary', 'form', 'sticky']) {
      expect(status.querySelector(`[data-skeleton="${part}"]`)).toBeInTheDocument();
    }
    // Real labels, so the fields line up with the form that replaces them.
    expect(screen.getByText('เบอร์โทรศัพท์')).toBeInTheDocument();
    // Sticky footer after <main>, like CheckoutStep.
    expect(screen.getByRole('main')).not.toContainElement(
      status.querySelector('[data-skeleton="sticky"]'),
    );
  });

  it('e-ticket: header and ticket placeholders', () => {
    render(<BookingLoading />);
    const status = screen.getByRole('status', { name: 'กำลังโหลด' });
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status.querySelectorAll('[data-skeleton]')).toHaveLength(2);
  });
});
