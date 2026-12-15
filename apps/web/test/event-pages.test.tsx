import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomePage from '@/app/(home)/page';
import EventDetailPage from '@/app/events/[slug]/(event)/page';
import { ZoneStep } from '@/app/events/[slug]/(event)/ZoneStep';
import { ApiClientError, serverApi } from '@/lib/api';
import { EVENT, ZONES } from './fixtures';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

const getSpy = vi.spyOn(serverApi, 'get');

afterEach(() => getSpy.mockReset());

describe('event list page (/)', () => {
  it('renders one card per event', async () => {
    getSpy.mockResolvedValue([EVENT, { ...EVENT, id: 'e2', slug: 'second', title: 'Second' }]);
    render(await HomePage());
    expect(getSpy).toHaveBeenCalledWith('/events');
    expect(screen.getByRole('heading', { level: 1, name: 'คอนเสิร์ตที่เปิดขาย' })).toBeInTheDocument();
    const list = screen.getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
  });

  it('shows an empty state with a way forward when nothing is on sale', async () => {
    getSpy.mockResolvedValue([]);
    render(await HomePage());
    expect(screen.getByText('ยังไม่มีงานที่เปิดขาย')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'โหลดใหม่' })).toHaveAttribute('href', '/');
  });
});

describe('event detail page (/events/[slug])', () => {
  const props = (slug: string) => ({ params: Promise.resolve({ slug }) });

  it('shows the event with its date, venue and zone map', async () => {
    getSpy.mockResolvedValue(EVENT);
    render(await EventDetailPage(props(EVENT.slug)));
    expect(getSpy).toHaveBeenCalledWith('/events/neon-tide-live-2027');
    expect(screen.getByRole('heading', { level: 1, name: EVENT.title })).toBeInTheDocument();
    expect(screen.getByText('ส. 16 ม.ค. 2027 · 19:00')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'ผังโซน' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'กลับหน้ารายการงาน' })).toHaveAttribute('href', '/');
  });

  it('puts the CTA footer after <main>, not inside it', async () => {
    getSpy.mockResolvedValue(EVENT);
    render(await EventDetailPage(props(EVENT.slug)));
    const main = screen.getByRole('main');
    const footer = screen.getByRole('contentinfo');
    expect(within(main).getByText('ส. 16 ม.ค. 2027 · 19:00')).toBeInTheDocument();
    expect(within(footer).getByRole('button', { name: 'เลือกที่นั่ง' })).toBeDisabled();
    expect(main).not.toContainElement(footer);
    expect(main.nextElementSibling).toBe(footer);
  });

  it('turns an API 404 into the not-found page', async () => {
    getSpy.mockRejectedValue(new ApiClientError(404, 'NOT_FOUND', 'Event not found'));
    await expect(EventDetailPage(props('nope'))).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('lets other API errors reach error.tsx', async () => {
    getSpy.mockRejectedValue(new ApiClientError(500, 'INTERNAL', 'boom'));
    await expect(EventDetailPage(props('x'))).rejects.toMatchObject({ status: 500 });
  });
});

describe('ZoneStep', () => {
  const cta = () => screen.getByRole('button', { name: 'เลือกที่นั่ง' });

  it('keeps "เลือกที่นั่ง" disabled until a zone is chosen', () => {
    render(<ZoneStep slug="neon" zones={ZONES} />);
    expect(cta()).toBeDisabled();
    expect(screen.getByText('เลือกโซนก่อน')).toBeInTheDocument();
  });

  it('shows zone, count and total, then links to the seat map with qty', async () => {
    render(<ZoneStep slug="neon" zones={ZONES} />);
    await userEvent.click(screen.getByRole('button', { name: /^VIP/ }));
    await userEvent.click(screen.getByRole('button', { name: 'เพิ่มจำนวนบัตร' }));
    expect(screen.getByText('VIP · 2 ใบ')).toBeInTheDocument();
    expect(screen.getByText('฿13,000')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'เลือกที่นั่ง' })).toHaveAttribute(
      'href',
      `/events/neon/zones/${ZONES[0]?.id}?qty=2`,
    );
  });

  it('lowers the count when the new zone has fewer seats left', async () => {
    render(<ZoneStep slug="neon" zones={ZONES} />);
    await userEvent.click(screen.getByRole('button', { name: /^VIP/ }));
    for (let i = 0; i < 4; i++) {
      await userEvent.click(screen.getByRole('button', { name: 'เพิ่มจำนวนบัตร' }));
    }
    await userEvent.click(screen.getByRole('button', { name: /^GOLD/ }));
    expect(screen.getByText('GOLD · 3 ใบ')).toBeInTheDocument();
  });

  it('says so when every zone is sold out', () => {
    render(<ZoneStep slug="neon" zones={ZONES.map((z) => ({ ...z, availableSeats: 0 }))} />);
    expect(screen.getByText('บัตรงานนี้ขายหมดทุกโซนแล้ว')).toBeInTheDocument();
  });
});
