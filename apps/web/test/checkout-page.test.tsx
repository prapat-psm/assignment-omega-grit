import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Activity } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CheckoutStep } from '@/app/checkout/[holdId]/(form)/CheckoutStep';
import CheckoutPage from '@/app/checkout/[holdId]/(form)/page';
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
const field = (name: string) => screen.getByLabelText(name);
const next = () => screen.getByRole('button', { name: 'ถัดไป: ชำระเงิน' });

async function fill(contact = CONTACT) {
  await userEvent.type(field('ชื่อ-นามสกุล'), contact.customerName);
  await userEvent.type(field('อีเมล'), contact.email);
  await userEvent.type(field('เบอร์โทรศัพท์'), contact.phone);
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  router.push.mockReset();
  router.replace.mockReset();
  sessionStorage.clear();
});

describe('checkout page (/checkout/[holdId])', () => {
  it('loads the hold and shows countdown, summary and the contact form', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(HOLD.serverNow));
    const get = vi.spyOn(serverApi, 'get').mockResolvedValue(HOLD);

    render(await CheckoutPage(props()));

    expect(get).toHaveBeenCalledWith(`/holds/${HOLD.holdId}`);
    expect(screen.getByRole('timer')).toHaveTextContent('10:00');
    expect(screen.getByText(HOLD.event.title)).toBeInTheDocument();
    expect(screen.getByText('A1, A2')).toBeInTheDocument();
    expect(screen.getByText('฿6,500 × 2')).toBeInTheDocument();
    expect(screen.getAllByText('฿13,000').length).toBeGreaterThan(0);
    expect(field('ชื่อ-นามสกุล')).toBeInTheDocument();
  });

  it('shows the expired sheet when the hold is already gone (410)', async () => {
    vi.spyOn(serverApi, 'get').mockRejectedValue(
      new ApiClientError(410, 'HOLD_EXPIRED', 'Hold has expired'),
    );
    render(await CheckoutPage(props()));
    expect(screen.getByRole('dialog', { name: 'หมดเวลาจองที่นั่ง' })).toBeInTheDocument();
    // No hold = no event to go back to: start from the event list.
    expect(screen.getByRole('link', { name: 'เลือกที่นั่งใหม่' })).toHaveAttribute('href', '/');
  });

  it.each([
    [404, 'NOT_FOUND'],
    [400, 'VALIDATION'],
  ] as const)('is not found for an unknown or malformed hold id (%i)', async (status, code) => {
    vi.spyOn(serverApi, 'get').mockRejectedValue(new ApiClientError(status, code, 'x'));
    await expect(CheckoutPage(props('nope'))).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('lets the error page handle a server failure', async () => {
    vi.spyOn(serverApi, 'get').mockRejectedValue(new ApiClientError(500, 'INTERNAL', 'x'));
    await expect(CheckoutPage(props())).rejects.toMatchObject({ status: 500 });
  });
});

describe('checkout form', () => {
  it('shows a Thai error for phone "123" and does not go on', async () => {
    render(<CheckoutStep hold={HOLD} />);
    await fill({ ...CONTACT, phone: '123' });
    await userEvent.click(next());

    expect(screen.getByText('เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก')).toBeInTheDocument();
    expect(field('เบอร์โทรศัพท์')).toHaveAttribute('aria-invalid', 'true');
    expect(router.push).not.toHaveBeenCalled();
    expect(loadContact(HOLD.holdId)).toBeNull();
  });

  it('asks for a name and a valid email', async () => {
    render(<CheckoutStep hold={HOLD} />);
    await userEvent.type(field('อีเมล'), 'not-an-email');
    await userEvent.click(next());
    expect(screen.getByText('กรอกชื่อ-นามสกุล')).toBeInTheDocument();
    expect(screen.getByText('อีเมลไม่ถูกต้อง')).toBeInTheDocument();
  });

  it('clears a field error as soon as the user edits that field', async () => {
    render(<CheckoutStep hold={HOLD} />);
    await userEvent.click(next());
    expect(screen.getByText('กรอกชื่อ-นามสกุล')).toBeInTheDocument();
    await userEvent.type(field('ชื่อ-นามสกุล'), 'ส');
    expect(screen.queryByText('กรอกชื่อ-นามสกุล')).not.toBeInTheDocument();
    expect(screen.getByText('อีเมลไม่ถูกต้อง')).toBeInTheDocument();
  });

  it('moves focus to the first invalid field so keyboard and screen reader users land on it', async () => {
    render(<CheckoutStep hold={HOLD} />);
    await userEvent.type(field('ชื่อ-นามสกุล'), 'สมชาย');
    await userEvent.click(next());
    await waitFor(() => expect(field('อีเมล')).toHaveFocus());
  });

  it('does not show errors while typing before the first submit', async () => {
    render(<CheckoutStep hold={HOLD} />);
    await userEvent.type(field('อีเมล'), 'not-an-email');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an error again when a fixed field is broken after submit', async () => {
    render(<CheckoutStep hold={HOLD} />);
    await fill();
    await userEvent.click(next());
    await userEvent.clear(field('อีเมล'));
    expect(await screen.findByText('อีเมลไม่ถูกต้อง')).toBeInTheDocument();
  });

  it('keeps only digits in the phone field', async () => {
    render(<CheckoutStep hold={HOLD} />);
    await userEvent.type(field('เบอร์โทรศัพท์'), '081-234 5678');
    expect(field('เบอร์โทรศัพท์')).toHaveValue('0812345678');
  });

  it('saves the name trimmed', async () => {
    render(<CheckoutStep hold={HOLD} />);
    await fill({ ...CONTACT, customerName: '  สมชาย ใจดี  ' });
    await userEvent.click(next());
    expect(loadContact(HOLD.holdId)).toEqual(CONTACT);
  });

  it('saves the contact for this hold and goes to payment', async () => {
    render(<CheckoutStep hold={HOLD} />);
    await fill();
    await userEvent.click(next());

    expect(loadContact(HOLD.holdId)).toEqual(CONTACT);
    expect(router.push).toHaveBeenCalledWith(`/checkout/${HOLD.holdId}/payment`);
  });

  it('fills the form again when coming back from payment', () => {
    saveContact(HOLD.holdId, CONTACT);
    render(<CheckoutStep hold={HOLD} />);
    expect(field('อีเมล')).toHaveValue(CONTACT.email);
  });

  it('"เปลี่ยนที่นั่ง" releases the hold, then goes back to the seat map', async () => {
    saveContact(HOLD.holdId, CONTACT);
    const del = vi.spyOn(clientApi, 'del').mockResolvedValue(undefined);
    render(<CheckoutStep hold={HOLD} />);

    await userEvent.click(screen.getByRole('button', { name: 'เปลี่ยนที่นั่ง' }));

    expect(del).toHaveBeenCalledWith(`/holds/${HOLD.holdId}`);
    expect(router.push).toHaveBeenCalledWith(SEAT_MAP);
    expect(del.mock.invocationCallOrder[0]).toBeLessThan(router.push.mock.invocationCallOrder[0]!);
    expect(loadContact(HOLD.holdId)).toBeNull();
  });

  it('remembers the hold was given back, so browser back leaves this page again', async () => {
    vi.spyOn(clientApi, 'del').mockResolvedValue(undefined);
    const ui = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <CheckoutStep hold={HOLD} />
      </Activity>
    );
    const { rerender } = render(ui('visible'));
    await userEvent.click(screen.getByRole('button', { name: 'เปลี่ยนที่นั่ง' }));
    expect(loadHoldOutcome(HOLD.holdId)).toEqual({ kind: 'released' });

    // Next keeps this page hidden; browser back shows the same instance again.
    rerender(ui('hidden'));
    rerender(ui('visible'));

    expect(router.replace).toHaveBeenCalledWith(SEAT_MAP);
  });

  it('goes to the e-ticket instead of the form when this hold was already paid', () => {
    saveHoldOutcome(HOLD.holdId, { kind: 'booked', code: BOOKING.code });
    render(<CheckoutStep hold={HOLD} />);
    expect(router.replace).toHaveBeenCalledWith(`/bookings/${BOOKING.code}`);
  });

  it('stays on the form while the hold is open', () => {
    render(<CheckoutStep hold={HOLD} />);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('still goes back to the seat map when releasing fails (the hold expires anyway)', async () => {
    vi.spyOn(clientApi, 'del').mockRejectedValue(new ApiClientError(0, 'INTERNAL', 'offline'));
    render(<CheckoutStep hold={HOLD} />);
    await userEvent.click(screen.getByRole('button', { name: 'เปลี่ยนที่นั่ง' }));
    expect(router.push).toHaveBeenCalledWith(SEAT_MAP);
  });

  it('shows the expired sheet with a link to the seat map when the countdown ends', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(HOLD.serverNow));
    saveContact(HOLD.holdId, CONTACT);
    render(<CheckoutStep hold={HOLD} />);

    act(() => vi.advanceTimersByTime(600_000));

    expect(screen.getByRole('dialog', { name: 'หมดเวลาจองที่นั่ง' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'เลือกที่นั่งใหม่' })).toHaveAttribute('href', SEAT_MAP);
    expect(next()).toBeDisabled();
    expect(loadContact(HOLD.holdId)).toBeNull();
  });
});
