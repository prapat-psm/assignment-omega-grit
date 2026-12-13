import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BookingPage from '@/app/bookings/[code]/page';
import { ApiClientError, serverApi } from '@/lib/api';
import { BOOKING } from './fixtures';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

const props = (code = BOOKING.code) => ({ params: Promise.resolve({ code }) });

afterEach(() => vi.restoreAllMocks());

describe('booking page (/bookings/[code])', () => {
  it('shows the e-ticket: success, QR, code, masked contact, mock payment', async () => {
    const get = vi.spyOn(serverApi, 'get').mockResolvedValue(BOOKING);
    render(await BookingPage(props()));

    expect(get).toHaveBeenCalledWith(`/bookings/${BOOKING.code}`);
    expect(screen.getByRole('heading', { name: 'จองสำเร็จ!' })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('โหมดจำลอง · ไม่มีการตัดเงินจริง');
    expect(screen.getByText(BOOKING.code)).toBeInTheDocument();
    expect(
      await screen.findByRole('img', { name: `QR ของการจอง ${BOOKING.code}` }),
    ).toHaveAttribute('data-value', `${window.location.origin}/bookings/${BOOKING.code}`);
    expect(screen.getByText(BOOKING.event.title)).toBeInTheDocument();
    expect(screen.getByText('ส. 16 ม.ค. 2027 · 19:00')).toBeInTheDocument();
    expect(screen.getByText('A1, A2')).toBeInTheDocument();
    expect(screen.getByText('so***@example.com')).toBeInTheDocument();
    expect(screen.getByText('08*****678')).toBeInTheDocument();
    expect(screen.getByText('฿13,000')).toBeInTheDocument();
    expect(screen.getByText('ชำระผ่าน PromptPay (จำลอง)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'กลับหน้าแรก' })).toHaveAttribute('href', '/');
  });

  it('never shows raw contact data', async () => {
    vi.spyOn(serverApi, 'get').mockResolvedValue(BOOKING);
    const { container } = render(await BookingPage(props()));
    expect(container.textContent).not.toContain('somchai@example.com');
    expect(container.textContent).not.toContain('0812345678');
  });

  it('is not found for an unknown booking code', async () => {
    vi.spyOn(serverApi, 'get').mockRejectedValue(new ApiClientError(404, 'NOT_FOUND', 'x'));
    await expect(BookingPage(props('OMG-NOPE00'))).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('lets the error page handle a server failure', async () => {
    vi.spyOn(serverApi, 'get').mockRejectedValue(new ApiClientError(500, 'INTERNAL', 'x'));
    await expect(BookingPage(props())).rejects.toMatchObject({ status: 500 });
  });
});
