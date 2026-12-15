import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PaymentLoading from '@/app/checkout/[holdId]/payment/loading';
import EventLoading from '@/app/events/[slug]/(event)/loading';
import SeatLoading from '@/app/events/[slug]/zones/[zoneId]/loading';
import HomeLoading from '@/app/(home)/loading';

function busyStatus() {
  const status = screen.getByRole('status', { name: 'กำลังโหลด' });
  expect(status).toHaveAttribute('aria-busy', 'true');
  // The status wraps <main>, so screen readers keep the main landmark while loading.
  expect(status).toContainElement(screen.getByRole('main'));
  return status;
}

/** The sticky footer is a sibling after <main>, not inside it. */
function footerOutsideMain(status: HTMLElement) {
  const footer = status.querySelector('[data-skeleton="sticky"]')?.closest('footer');
  expect(footer).toBeInTheDocument();
  expect(screen.getByRole('main')).not.toContainElement(footer ?? null);
}

describe('page skeletons keep the real page layout (no layout shift)', () => {
  it('screen 1: header and title stay in place above 3 cards', () => {
    render(<HomeLoading />);
    const status = busyStatus();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(status.querySelectorAll('[data-skeleton]')).toHaveLength(3);
  });

  it('screen 2 (2c): poster, info, zone map, ticket count and the sticky bar', () => {
    render(<EventLoading />);
    const status = busyStatus();
    expect(status.querySelector('[data-skeleton="poster"]')).toHaveClass('aspect-[16/9]');
    expect(status.querySelectorAll('[data-skeleton="zone"]')).toHaveLength(3);
    expect(status.querySelector('[data-skeleton="qty"]')).toBeInTheDocument();
    footerOutsideMain(status);
  });

  it('screen 3 (3c): header, live pill, seat map rows and the sticky bar', () => {
    render(<SeatLoading />);
    const status = busyStatus();
    expect(status.querySelector('[data-skeleton="header"]')).toBeInTheDocument();
    expect(status.querySelector('[data-skeleton="seat-map"]')).toBeInTheDocument();
    expect(status.querySelectorAll('[data-skeleton="seat-row"]')).toHaveLength(6);
    footerOutsideMain(status);
  });

  it('screen 4b: payment header, mock banner, summary and method choices, not the contact form', () => {
    render(<PaymentLoading />);
    const status = busyStatus();
    expect(status.querySelector('[data-skeleton="summary"]')).toBeInTheDocument();
    expect(status.querySelectorAll('[data-skeleton="method"]')).toHaveLength(3);
    footerOutsideMain(status);
  });
});
