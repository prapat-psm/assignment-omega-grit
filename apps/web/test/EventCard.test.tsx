import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EventCard } from '@/components/EventCard';
import { EVENT } from './fixtures';

describe('EventCard', () => {
  it('links to the event and shows title, artist, Thai date, venue and starting price', () => {
    render(<EventCard event={EVENT} />);
    const card = screen.getByRole('link');
    expect(card).toHaveAttribute('href', '/events/neon-tide-live-2027');
    expect(screen.getByRole('heading', { name: EVENT.title })).toBeInTheDocument();
    expect(card).toHaveTextContent('Neon Tide');
    expect(card).toHaveTextContent('ส. 16 ม.ค. 2027 · 19:00');
    expect(card).toHaveTextContent('Impact Arena, Muang Thong Thani');
    expect(card).toHaveTextContent('เริ่มต้น ฿2,500');
    expect(card).toHaveTextContent('ซื้อบัตร');
  });
});
