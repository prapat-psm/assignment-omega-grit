import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ExpiredSheet } from '@/components/ExpiredSheet';
import { MockBanner } from '@/components/MockBanner';
import { OrderSummary } from '@/components/OrderSummary';
import { PaymentMethodPicker } from '@/components/PaymentMethodPicker';
import { TicketQr } from '@/components/TicketQr';
import { HOLD } from './fixtures';

describe('MockBanner', () => {
  it('says no real money is charged (DESIGN.md §5 copy)', () => {
    render(<MockBanner />);
    expect(screen.getByRole('note')).toHaveTextContent('โหมดจำลอง · ไม่มีการตัดเงินจริง');
  });
});

describe('ExpiredSheet', () => {
  it('is a modal dialog with the standard copy and a way back, focused', () => {
    render(<ExpiredSheet href="/events/neon/zones/z?qty=2" />);
    const dialog = screen.getByRole('dialog', { name: 'หมดเวลาจองที่นั่ง' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    const back = screen.getByRole('link', { name: 'เลือกที่นั่งใหม่' });
    expect(back).toHaveAttribute('href', '/events/neon/zones/z?qty=2');
    expect(back).toHaveFocus();
  });
});

describe('PaymentMethodPicker', () => {
  it('offers the three mock methods with nothing picked', () => {
    render(<PaymentMethodPicker value={null} onChange={vi.fn()} />);
    expect(screen.getByRole('radiogroup', { name: 'เลือกวิธีชำระเงิน' })).toBeInTheDocument();
    for (const name of ['PromptPay', 'บัตรเครดิต/เดบิต', 'Mobile Banking']) {
      expect(screen.getByRole('radio', { name: new RegExp(name) })).not.toBeChecked();
    }
  });

  it('reports the method that was picked', async () => {
    const onChange = vi.fn();
    render(<PaymentMethodPicker value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: /PromptPay/ }));
    expect(onChange).toHaveBeenCalledWith('promptpay');
  });

  it('shows a sample QR for PromptPay', async () => {
    render(<PaymentMethodPicker value="promptpay" onChange={vi.fn()} />);
    expect(screen.getByRole('radio', { name: /PromptPay/ })).toBeChecked();
    expect(screen.getByText('QR ตัวอย่าง (จำลอง)')).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'QR PromptPay ตัวอย่าง' })).toBeInTheDocument();
  });

  it('shows sample card fields that cannot be typed into', () => {
    render(<PaymentMethodPicker value="card" onChange={vi.fn()} />);
    const number = screen.getByLabelText('หมายเลขบัตร (ตัวอย่าง)');
    expect(number).toBeDisabled();
    expect(number).toHaveValue('4242 4242 4242 4242');
  });

  it('shows generic banks for mobile banking', () => {
    render(<PaymentMethodPicker value="mobile_banking" onChange={vi.fn()} />);
    expect(screen.getAllByText(/^ธนาคาร [ABCD]$/)).toHaveLength(4);
  });
});

describe('TicketQr', () => {
  it('turns a path into an absolute URL before encoding it', async () => {
    render(<TicketQr value="/bookings/OMG-K7Q2MX" label="QR ของการจอง OMG-K7Q2MX" />);
    const img = await screen.findByRole('img', { name: 'QR ของการจอง OMG-K7Q2MX' });
    expect(img.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
    expect(img).toHaveAttribute('data-value', `${window.location.origin}/bookings/OMG-K7Q2MX`);
  });
});

describe('OrderSummary', () => {
  it('shows event, zone, seats, price per seat and total', () => {
    render(<OrderSummary hold={HOLD} />);
    const summary = screen.getByRole('region', { name: 'สรุปรายการ' });
    expect(summary).toHaveTextContent(HOLD.event.title);
    expect(summary).toHaveTextContent('VIP');
    expect(summary).toHaveTextContent('A1, A2');
    expect(summary).toHaveTextContent('฿6,500 × 2');
    expect(summary).toHaveTextContent('฿13,000');
  });
});
