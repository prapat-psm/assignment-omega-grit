import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SeatMap } from '@/components/SeatMap';
import { SEATS } from './fixtures';

const seat = (name: string) => screen.getByRole('button', { name });

/** SeatMap is controlled: keep the selection the way the page does. */
function Picker({ qty }: { qty: number }) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <SeatMap
      seats={SEATS}
      qty={qty}
      selected={selected}
      onToggle={(id) =>
        setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
      }
    />
  );
}

describe('SeatMap', () => {
  it('groups seats into rows with the row label on the left', () => {
    render(<SeatMap seats={[...SEATS].reverse()} qty={2} selected={[]} onToggle={vi.fn()} />);
    const rows = screen.getAllByRole('group', { name: /^แถว / });
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual(['แถว A', 'แถว B']);
    expect(
      within(rows[0]!)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['1', '2', '', '4']);
  });

  it('names every seat with its row, number and state for screen readers', () => {
    render(<SeatMap seats={SEATS} qty={2} selected={[SEATS[1]!.id]} onToggle={vi.fn()} />);
    expect(seat('แถว A ที่นั่ง 1 ว่าง')).toBeEnabled();
    expect(seat('แถว A ที่นั่ง 2 ที่เลือก')).toHaveAttribute('aria-pressed', 'true');
    expect(seat('แถว A ที่นั่ง 3 จองแล้ว')).toBeDisabled();
    expect(seat('แถว B ที่นั่ง 1 กำลังถูกจอง')).toBeDisabled();
  });

  it('with qty 2, clicking 3 available seats leaves 2 selected', async () => {
    render(<Picker qty={2} />);
    await userEvent.click(seat('แถว A ที่นั่ง 1 ว่าง'));
    await userEvent.click(seat('แถว A ที่นั่ง 2 ว่าง'));
    await userEvent.click(seat('แถว A ที่นั่ง 4 ว่าง'));
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(2);
    expect(seat('แถว A ที่นั่ง 4 ว่าง')).toHaveAttribute('aria-pressed', 'false');
  });

  it('lets a selected seat be clicked again to free a slot', async () => {
    render(<Picker qty={1} />);
    await userEvent.click(seat('แถว A ที่นั่ง 1 ว่าง'));
    await userEvent.click(seat('แถว A ที่นั่ง 1 ที่เลือก'));
    await userEvent.click(seat('แถว A ที่นั่ง 2 ว่าง'));
    expect(seat('แถว A ที่นั่ง 2 ที่เลือก')).toBeInTheDocument();
  });

  it('does nothing when a booked or held seat is clicked', async () => {
    const onToggle = vi.fn();
    render(<SeatMap seats={SEATS} qty={2} selected={[]} onToggle={onToggle} />);
    await userEvent.click(seat('แถว A ที่นั่ง 3 จองแล้ว'));
    await userEvent.click(seat('แถว B ที่นั่ง 1 กำลังถูกจอง'));
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('shows a legend for all four seat states', () => {
    render(<SeatMap seats={SEATS} qty={2} selected={[]} onToggle={vi.fn()} />);
    const legend = screen.getByRole('list', { name: 'คำอธิบายสถานะที่นั่ง' });
    expect(
      within(legend)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['ว่าง', 'ที่เลือก', 'กำลังถูกจอง', 'จองแล้ว']);
  });

  it('keeps a wide map scrolling inside its own box', () => {
    render(<SeatMap seats={SEATS} qty={2} selected={[]} onToggle={vi.fn()} />);
    expect(screen.getByRole('group', { name: 'ผังที่นั่ง' })).toHaveClass('overflow-x-auto');
  });
});
