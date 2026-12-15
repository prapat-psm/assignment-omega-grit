import type { Booking } from '@omega/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PaymentPage from '@/app/checkout/[holdId]/payment/page';
import { PaymentStep } from '@/app/checkout/[holdId]/payment/PaymentStep';
import { ApiClientError, clientApi, serverApi } from '@/lib/api';
import { loadContact, loadHoldOutcome, saveContact, saveHoldOutcome } from '@/lib/checkout-storage';
import { BOOKING, HOLD } from './fixtures';

const router = { push: vi.fn(), replace: vi.fn() };
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

const CONTACT = { customerName: 'สมชาย ใจดี', email: 'somchai@example.com', phone: '0812345678' };
const SEAT_MAP = `/events/${HOLD.event.slug}/zones/${HOLD.zoneId}?qty=2`;
const props = (holdId = HOLD.holdId) => ({ params: Promise.resolve({ holdId }) });
const payButton = () => screen.getByRole('button', { name: /ชำระเงิน|กำลังชำระเงิน/ });

// Fake timers drive the 1.5 s mock processing and the countdown. fireEvent, not userEvent:
// Testing Library's async helpers wait on a real setTimeout(0) that fake timers never run.
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(HOLD.serverNow));
  saveContact(HOLD.holdId, CONTACT);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  router.push.mockReset();
  router.replace.mockReset();
  sessionStorage.clear();
});

/** Pick PromptPay, press pay, and let the 1.5 s fake processing run. */
async function payWithPromptPay() {
  fireEvent.click(screen.getByRole('radio', { name: /PromptPay/ }));
  fireEvent.click(payButton());
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1_500);
  });
}

describe('payment page (/checkout/[holdId]/payment)', () => {
  it('loads the hold and shows the mock banner, timer and summary', async () => {
    vi.spyOn(serverApi, 'get').mockResolvedValue(HOLD);
    render(await PaymentPage(props()));
    expect(screen.getByRole('note')).toHaveTextContent('โหมดจำลอง · ไม่มีการตัดเงินจริง');
    expect(screen.getByRole('timer')).toHaveTextContent('10:00');
    expect(screen.getByRole('region', { name: 'สรุปรายการ' })).toHaveTextContent('A1, A2');
  });

  it('shows the expired sheet when the hold is already gone (410)', async () => {
    vi.spyOn(serverApi, 'get').mockRejectedValue(new ApiClientError(410, 'HOLD_EXPIRED', 'x'));
    render(await PaymentPage(props()));
    expect(screen.getByRole('dialog', { name: 'หมดเวลาจองที่นั่ง' })).toBeInTheDocument();
  });

  it('is not found for an unknown hold', async () => {
    vi.spyOn(serverApi, 'get').mockRejectedValue(new ApiClientError(404, 'NOT_FOUND', 'x'));
    await expect(PaymentPage(props())).rejects.toThrow('NEXT_NOT_FOUND');
  });
});

describe('mock payment', () => {
  it('sends the user back to checkout when no contact was saved (new tab, storage cleared)', () => {
    sessionStorage.clear();
    render(<PaymentStep hold={HOLD} />);
    expect(router.replace).toHaveBeenCalledWith(`/checkout/${HOLD.holdId}`);
    expect(screen.queryByRole('button', { name: /ชำระเงิน/ })).not.toBeInTheDocument();
    // Until it moves on, the same skeleton as loading.tsx: no third look in between.
    const status = screen.getByRole('status', { name: 'กำลังโหลด' });
    expect(status.querySelectorAll('[data-skeleton="method"]')).toHaveLength(3);
  });

  it('recaps the contact masked, with a link to edit it', () => {
    render(<PaymentStep hold={HOLD} />);
    expect(screen.getByText('สมชาย ใจดี · so***@example.com · 08*****678')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'แก้ไข' })).toHaveAttribute(
      'href',
      `/checkout/${HOLD.holdId}`,
    );
  });

  it('keeps the pay button disabled until a method is chosen', async () => {
    render(<PaymentStep hold={HOLD} />);
    expect(payButton()).toHaveTextContent('ชำระเงิน ฿13,000 (จำลอง)');
    expect(payButton()).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: /PromptPay/ }));
    expect(payButton()).toBeEnabled();
  });

  it('sends one POST /bookings even when pay is pressed twice', async () => {
    const post = vi.spyOn(clientApi, 'post').mockResolvedValue(BOOKING);
    render(<PaymentStep hold={HOLD} />);
    fireEvent.click(screen.getByRole('radio', { name: /PromptPay/ }));
    const button = payButton();
    // Two taps in one tick: React has not re-rendered the button as disabled in between.
    act(() => {
      button.click();
      button.click();
    });
    fireEvent.click(button);
    expect(screen.getByText('กำลังชำระเงิน…', { selector: 'p' })).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_500);
    });

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/bookings', {
      holdId: HOLD.holdId,
      ...CONTACT,
      paymentMethod: 'promptpay',
    });
  });

  it('does not book before the 1.5 s mock processing ends', async () => {
    const post = vi.spyOn(clientApi, 'post').mockResolvedValue(BOOKING);
    render(<PaymentStep hold={HOLD} />);
    fireEvent.click(screen.getByRole('radio', { name: /PromptPay/ }));
    fireEvent.click(payButton());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_400);
    });
    expect(post).not.toHaveBeenCalled();
  });

  it('goes to the e-ticket on success and forgets the contact', async () => {
    vi.spyOn(clientApi, 'post').mockResolvedValue(BOOKING satisfies Booking);
    render(<PaymentStep hold={HOLD} />);
    await payWithPromptPay();
    expect(router.replace).toHaveBeenCalledWith(`/bookings/${BOOKING.code}`);
    expect(loadContact(HOLD.holdId)).toBeNull();
    expect(loadHoldOutcome(HOLD.holdId)).toEqual({ kind: 'booked', code: BOOKING.code });
  });

  it('never shows the pay form again for a paid hold (browser back): goes to the e-ticket', () => {
    sessionStorage.clear();
    saveHoldOutcome(HOLD.holdId, { kind: 'booked', code: BOOKING.code });
    render(<PaymentStep hold={HOLD} />);
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith(`/bookings/${BOOKING.code}`);
  });

  it('shows the expired sheet, never the success page, when the hold ends during payment (410)', async () => {
    vi.spyOn(clientApi, 'post').mockRejectedValue(
      new ApiClientError(410, 'HOLD_EXPIRED', 'Hold has expired'),
    );
    render(<PaymentStep hold={HOLD} />);
    await payWithPromptPay();
    expect(screen.getByRole('dialog', { name: 'หมดเวลาจองที่นั่ง' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'เลือกที่นั่งใหม่' })).toHaveAttribute('href', SEAT_MAP);
    expect(router.replace).not.toHaveBeenCalled();
    // The hold is dead: its contact data has no use left in the browser.
    expect(loadContact(HOLD.holdId)).toBeNull();
  });

  it.each([
    ['server error', new ApiClientError(500, 'INTERNAL', 'x')],
    ['network failure', new ApiClientError(0, 'INTERNAL', 'Network request failed')],
  ])('on %s says so and lets the user pay again', async (_name, error) => {
    const post = vi
      .spyOn(clientApi, 'post')
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(BOOKING);
    render(<PaymentStep hold={HOLD} />);
    await payWithPromptPay();

    expect(screen.getByRole('alert')).toHaveTextContent('ระบบขัดข้อง ลองใหม่อีกครั้ง');
    expect(payButton()).toBeEnabled();

    // Retrying is safe: POST /bookings is idempotent per hold.
    fireEvent.click(payButton());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_500);
    });
    expect(post).toHaveBeenCalledTimes(2);
    expect(router.replace).toHaveBeenCalledWith(`/bookings/${BOOKING.code}`);
  });

  it('sends the user back to checkout when the API rejects the saved contact (400)', async () => {
    vi.spyOn(clientApi, 'post').mockRejectedValue(new ApiClientError(400, 'VALIDATION', 'x'));
    render(<PaymentStep hold={HOLD} />);
    await payWithPromptPay();
    expect(router.replace).toHaveBeenCalledWith(`/checkout/${HOLD.holdId}`);
  });

  it('shows the expired sheet when the countdown ends on this page', () => {
    render(<PaymentStep hold={HOLD} />);
    act(() => vi.advanceTimersByTime(600_000));
    expect(screen.getByRole('dialog', { name: 'หมดเวลาจองที่นั่ง' })).toBeInTheDocument();
    expect(payButton()).toBeDisabled();
    expect(loadContact(HOLD.holdId)).toBeNull();
  });
});
