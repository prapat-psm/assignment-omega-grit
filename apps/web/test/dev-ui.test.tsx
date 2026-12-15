import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import UiPreviewPage from '@/app/dev/ui/page';

describe('/dev/ui preview', () => {
  it('has a section for every component', () => {
    render(<UiPreviewPage />);
    for (const title of [
      'Button',
      'Input',
      'EventCard',
      'ZoneMap + QtyPicker',
      'SeatButton + SeatMap',
      'Countdown',
      'OrderSummary + MockBanner',
      'PaymentMethodPicker',
      'TicketQr',
      'StickyBar',
      'Skeleton',
      'Toast',
      'ExpiredSheet',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    }
  });

  it('shows StickyBar as a footer in both widths, each in its own preview box', () => {
    render(<UiPreviewPage />);
    const footers = screen.getAllByRole('contentinfo');
    // page + narrow StickyBar, and the two StickyBarSkeletons.
    expect(footers).toHaveLength(4);
    expect(footers.map((f) => f.firstElementChild?.className)).toEqual([
      expect.stringContaining('max-w-[1440px]'),
      expect.stringContaining('max-w-[640px]'),
      expect.stringContaining('max-w-[1440px]'),
      expect.stringContaining('max-w-[640px]'),
    ]);
  });

  it('opens the expired sheet only on request, inside its box', () => {
    render(<UiPreviewPage />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'เปิด sheet' }));
    expect(screen.getByRole('dialog', { name: 'หมดเวลาจองที่นั่ง' })).toBeInTheDocument();
  });

  it('closes a toast and brings the toasts back', () => {
    render(<UiPreviewPage />);
    const toast = 'ที่นั่ง A3 เพิ่งถูกจอง';
    expect(screen.getByText(toast)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'ปิดข้อความ' })[0]!);
    expect(screen.queryByText(toast)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'แสดง toast อีกครั้ง' }));
    expect(screen.getByText(toast)).toBeInTheDocument();
  });

  it('lets every interactive sample be tried', () => {
    render(<UiPreviewPage />);
    const vip = screen.getByRole('button', { name: /^VIP/ });
    fireEvent.click(vip);
    expect(vip).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'เพิ่มจำนวนบัตร' }));
    expect(screen.getAllByRole('status').some((s) => s.textContent === '3')).toBe(true);

    const seat = screen.getByRole('button', { name: 'แถว B ที่นั่ง 1 ว่าง' });
    fireEvent.click(seat);
    expect(screen.getByRole('button', { name: 'แถว B ที่นั่ง 1 ที่เลือก' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'แถว B ที่นั่ง 1 ที่เลือก' }));
    expect(screen.getByRole('button', { name: 'แถว B ที่นั่ง 1 ว่าง' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /Mobile Banking/ }));
    expect(screen.getByRole('radio', { name: /Mobile Banking/ })).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: 'เปิด sheet' }));
    fireEvent.click(screen.getByRole('button', { name: 'ปิด sheet' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
