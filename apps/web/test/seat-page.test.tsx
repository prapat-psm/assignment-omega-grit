import type { Hold, SeatChangeEvent } from '@omega/shared';
import { act, render, screen } from '@testing-library/react';
import { Activity } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SeatPage from '@/app/events/[slug]/zones/[zoneId]/page';
import { SeatStep } from '@/app/events/[slug]/zones/[zoneId]/SeatStep';
import { ApiClientError, clientApi, serverApi } from '@/lib/api';
import { EVENT, HOLD, SEATS, ZONES } from './fixtures';

const router = { push: vi.fn(), replace: vi.fn() };
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
}));

// Drive the realtime hook by hand: grab the callbacks the page gives it.
const stream = vi.hoisted(() => ({
  live: true,
  onChange: (_: SeatChangeEvent) => {},
  refetch: () => {},
}));
vi.mock('@/hooks/useSeatStream', () => ({
  useSeatStream: (_slug: string, onChange: typeof stream.onChange, refetch: () => void) => {
    stream.onChange = onChange;
    stream.refetch = refetch;
    return { live: stream.live };
  },
}));

const VIP = ZONES[0]!;
const [A1, A2, , A4] = SEATS;
const seat = (name: string) => screen.getByRole('button', { name });
const confirmButton = () => screen.getByRole('button', { name: /ยืนยัน|กำลังล็อก/ });

function renderStep(qty = 2) {
  return render(
    <SeatStep slug={EVENT.slug} eventId={EVENT.id} zone={VIP} qty={qty} initialSeats={SEATS} />,
  );
}
async function pickA1A2() {
  await userEvent.click(seat('แถว A ที่นั่ง 1 ว่าง'));
  await userEvent.click(seat('แถว A ที่นั่ง 2 ว่าง'));
}

beforeEach(() => {
  stream.live = true;
});
afterEach(() => {
  vi.restoreAllMocks();
  router.push.mockReset();
  router.replace.mockReset();
});

describe('seat page (/events/[slug]/zones/[zoneId])', () => {
  const props = (zoneId: string, qty?: string) => ({
    params: Promise.resolve({ slug: EVENT.slug, zoneId }),
    searchParams: Promise.resolve({ qty }),
  });

  it('loads the event and the zone seats, and shows zone, price and how many to pick', async () => {
    const get = vi
      .spyOn(serverApi, 'get')
      .mockImplementation(async (path) => (path.endsWith('/seats') ? SEATS : EVENT) as never);
    render(await SeatPage(props(VIP.id, '2')));
    expect(get).toHaveBeenCalledWith(`/events/${EVENT.slug}/zones/${VIP.id}/seats`);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('VIP · ฿6,500');
    expect(screen.getByText(/เลือก 2 ที่นั่ง/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'กลับไปเลือกโซน' })).toHaveAttribute(
      'href',
      `/events/${EVENT.slug}`,
    );
  });

  it.each([
    ['404', new ApiClientError(404, 'NOT_FOUND', 'Zone not found in this event')],
    ['400 (zone id not a uuid)', new ApiClientError(400, 'VALIDATION', 'bad id')],
  ])('turns an API %s into the not-found page', async (_name, err) => {
    vi.spyOn(serverApi, 'get').mockRejectedValue(err);
    await expect(SeatPage(props('nope'))).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it.each(['0', 'abc', '9', undefined])(
    'sends ?qty=%s back to the event page to pick again',
    async (qty) => {
      vi.spyOn(serverApi, 'get').mockImplementation(
        async (path) => (path.endsWith('/seats') ? SEATS : EVENT) as never,
      );
      await expect(SeatPage(props(VIP.id, qty))).rejects.toThrow(
        `NEXT_REDIRECT /events/${EVENT.slug}`,
      );
    },
  );

  it('sends a qty bigger than the seats left back to the event page', async () => {
    const event = {
      ...EVENT,
      zones: EVENT.zones.map((z) => (z.id === VIP.id ? { ...z, availableSeats: 1 } : z)),
    };
    vi.spyOn(serverApi, 'get').mockImplementation(
      async (path) => (path.endsWith('/seats') ? SEATS : event) as never,
    );
    await expect(SeatPage(props(VIP.id, '2'))).rejects.toThrow('NEXT_REDIRECT');
  });

  it('lets other API errors reach error.tsx', async () => {
    vi.spyOn(serverApi, 'get').mockRejectedValue(new ApiClientError(500, 'INTERNAL', 'boom'));
    await expect(SeatPage(props(VIP.id))).rejects.toMatchObject({ status: 500 });
  });
});

describe('SeatStep', () => {
  it('enables confirm only once qty seats are picked, with the seats and total', async () => {
    renderStep(2);
    expect(confirmButton()).toBeDisabled();
    expect(screen.getByText('เลือกแล้ว 0/2')).toBeInTheDocument();

    await pickA1A2();

    expect(confirmButton()).toBeEnabled();
    expect(confirmButton()).toHaveTextContent('ยืนยัน 2 ที่นั่ง');
    expect(screen.getByText('เลือกแล้ว 2/2 · A1, A2')).toBeInTheDocument();
    expect(screen.getByText('฿13,000')).toBeInTheDocument();
  });

  it('holds the picked seats and goes to checkout', async () => {
    const post = vi.spyOn(clientApi, 'post').mockResolvedValue(HOLD);
    renderStep(2);
    await pickA1A2();

    await userEvent.click(confirmButton());

    expect(post).toHaveBeenCalledWith('/holds', {
      eventId: EVENT.id,
      zoneId: VIP.id,
      seatIds: [A1!.id, A2!.id],
    });
    expect(router.push).toHaveBeenCalledWith(`/checkout/${HOLD.holdId}`);
  });

  it('on 409 reloads the seats, drops the taken one and says which', async () => {
    vi.spyOn(clientApi, 'post').mockRejectedValue(
      new ApiClientError(409, 'SEATS_UNAVAILABLE', 'Some seats were just taken'),
    );
    const get = vi
      .spyOn(clientApi, 'get')
      .mockResolvedValue(SEATS.map((s) => (s.id === A2!.id ? { ...s, status: 'held' } : s)));
    renderStep(2);
    await pickA1A2();

    await userEvent.click(confirmButton());

    expect(get).toHaveBeenCalledWith(`/events/${EVENT.slug}/zones/${VIP.id}/seats`);
    expect(screen.getByRole('alert')).toHaveTextContent('ที่นั่ง A2 เพิ่งถูกจอง');
    expect(seat('แถว A ที่นั่ง 2 กำลังถูกจอง')).toBeDisabled();
    expect(screen.getByText('เลือกแล้ว 1/2 · A1')).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });

  it.each([
    ['500', new ApiClientError(500, 'INTERNAL', 'Something went wrong')],
    ['network', new TypeError('Failed to fetch')],
  ])('on a %s error says the system failed and keeps confirm usable', async (_name, err) => {
    vi.spyOn(clientApi, 'post').mockRejectedValue(err);
    renderStep(2);
    await pickA1A2();
    await userEvent.click(confirmButton());
    expect(screen.getByRole('alert')).toHaveTextContent('ระบบขัดข้อง ลองใหม่อีกครั้ง');
    expect(confirmButton()).toBeEnabled();
    expect(screen.getByText('เลือกแล้ว 2/2 · A1, A2')).toBeInTheDocument();
  });

  // Next 16 Cache Components keeps a left page alive in <Activity mode="hidden">. Checkout's
  // "เปลี่ยนที่นั่ง" comes back to that same instance, so a stuck "holding" state shows up again.
  it('is ready to hold again when shown after leaving for checkout', async () => {
    vi.spyOn(clientApi, 'post').mockResolvedValue(HOLD);
    const ui = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <SeatStep slug={EVENT.slug} eventId={EVENT.id} zone={VIP} qty={2} initialSeats={SEATS} />
      </Activity>
    );
    const { rerender } = render(ui('visible'));
    await pickA1A2();
    await userEvent.click(confirmButton());
    expect(router.push).toHaveBeenCalledTimes(1);

    rerender(ui('hidden'));
    rerender(ui('visible'));

    expect(confirmButton()).toHaveTextContent('ยืนยัน 2 ที่นั่ง');
    expect(confirmButton()).toBeEnabled();
    await userEvent.click(confirmButton());
    expect(router.push).toHaveBeenCalledTimes(2);
  });

  it('sends one hold request however fast confirm is tapped', async () => {
    const post = vi.spyOn(clientApi, 'post').mockReturnValue(new Promise(() => {}));
    renderStep(2);
    await pickA1A2();
    const button = confirmButton();
    act(() => {
      button.click();
      button.click();
      button.click();
    });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('updates seats live and drops a picked seat someone else just took', async () => {
    renderStep(2);
    await pickA1A2();

    act(() => stream.onChange({ eventId: EVENT.id, seatIds: [A1!.id, A4!.id], status: 'booked' }));

    expect(screen.getByRole('alert')).toHaveTextContent('ที่นั่ง A1 เพิ่งถูกจอง');
    expect(seat('แถว A ที่นั่ง 1 จองแล้ว')).toBeDisabled();
    expect(seat('แถว A ที่นั่ง 4 จองแล้ว')).toBeDisabled();
    expect(screen.getByText('เลือกแล้ว 1/2 · A2')).toBeInTheDocument();
  });

  it('frees a seat live without a toast, and ignores changes of other events', () => {
    renderStep(2);
    act(() => stream.onChange({ eventId: EVENT.id, seatIds: [SEATS[4]!.id], status: 'available' }));
    act(() => stream.onChange({ eventId: 'other', seatIds: [A1!.id], status: 'booked' }));
    expect(seat('แถว B ที่นั่ง 1 ว่าง')).toBeEnabled();
    expect(seat('แถว A ที่นั่ง 1 ว่าง')).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not call its own hold "just taken" while going to checkout', async () => {
    let finish!: (h: Hold) => void;
    vi.spyOn(clientApi, 'post').mockReturnValue(new Promise((r) => (finish = r)));
    renderStep(2);
    await pickA1A2();
    await userEvent.click(confirmButton());
    expect(confirmButton()).toHaveTextContent('กำลังล็อกที่นั่ง…');

    act(() => stream.onChange({ eventId: EVENT.id, seatIds: [A1!.id, A2!.id], status: 'held' }));
    await act(async () => finish(HOLD));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(router.push).toHaveBeenCalledWith(`/checkout/${HOLD.holdId}`);
  });

  it('goes back to the event page when a reload finds the zone gone (demo reset)', async () => {
    vi.spyOn(clientApi, 'get').mockRejectedValue(new ApiClientError(404, 'NOT_FOUND', 'gone'));
    renderStep(2);
    await act(async () => stream.refetch());
    expect(router.replace).toHaveBeenCalledWith(`/events/${EVENT.slug}`);
  });

  it('keeps the seats it has when a reload fails for another reason', async () => {
    vi.spyOn(clientApi, 'get').mockRejectedValue(new ApiClientError(0, 'INTERNAL', 'offline'));
    renderStep(2);
    await act(async () => stream.refetch());
    expect(router.replace).not.toHaveBeenCalled();
    expect(seat('แถว A ที่นั่ง 1 ว่าง')).toBeInTheDocument();
  });

  it('says whether updates are live or polled', () => {
    stream.live = false;
    renderStep(2);
    expect(screen.getByText('อัปเดตทุก 5 วินาที')).toBeInTheDocument();
  });

  it('closes the toast when its close button is tapped', () => {
    renderStep(2);
    act(() => seat('แถว A ที่นั่ง 1 ว่าง').click());
    act(() => stream.onChange({ eventId: EVENT.id, seatIds: [A1!.id], status: 'held' }));
    act(() => screen.getByRole('button', { name: 'ปิดข้อความ' }).click());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('closes the toast by itself after a few seconds', async () => {
    vi.useFakeTimers();
    try {
      renderStep(2);
      // Pick then lose a seat to raise a toast.
      act(() => seat('แถว A ที่นั่ง 1 ว่าง').click());
      act(() => stream.onChange({ eventId: EVENT.id, seatIds: [A1!.id], status: 'held' }));
      expect(screen.getByRole('alert')).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(4_000));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
