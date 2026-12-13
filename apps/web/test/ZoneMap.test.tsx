import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ZoneMap } from '@/components/ZoneMap';
import { ZONES } from './fixtures';

const zoneButton = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });

describe('ZoneMap', () => {
  it('shows the stage on top and one block per zone with name, price and seats left', () => {
    render(<ZoneMap zones={ZONES} onSelect={vi.fn()} />);
    const map = screen.getByRole('group', { name: 'ผังโซน' });
    expect(within(map).getAllByText(/./)[0]).toHaveTextContent('STAGE');
    expect(within(map).getAllByRole('button')).toHaveLength(3);
    const vip = zoneButton('VIP');
    expect(vip).toHaveTextContent('฿6,500');
    expect(vip).toHaveTextContent('ว่าง 28 ที่');
    expect(zoneButton('GOLD')).toHaveTextContent('฿4,500');
  });

  it('orders zones by sortOrder (front of the stage first)', () => {
    render(<ZoneMap zones={[...ZONES].reverse()} onSelect={vi.fn()} />);
    const names = screen.getAllByRole('button').map((b) => b.textContent?.slice(0, 3));
    expect(names).toEqual(['VIP', 'GOL', 'SIL']);
  });

  it('paints each block with the zone color from the API', () => {
    render(<ZoneMap zones={ZONES} onSelect={vi.fn()} />);
    expect(zoneButton('VIP').style.getPropertyValue('--zone')).toBe('rgb(225 29 99)');
  });

  it('disables a sold-out zone and says it is full', async () => {
    const onSelect = vi.fn();
    render(<ZoneMap zones={ZONES} onSelect={onSelect} />);
    const silver = zoneButton('SILVER');
    expect(silver).toBeDisabled();
    expect(silver).toHaveTextContent('เต็ม');
    await userEvent.click(silver);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('skips a sold-out zone when tabbing with the keyboard', async () => {
    render(<ZoneMap zones={ZONES} onSelect={vi.fn()} />);
    await userEvent.tab();
    expect(zoneButton('VIP')).toHaveFocus();
    await userEvent.tab();
    expect(zoneButton('GOLD')).toHaveFocus();
    await userEvent.tab();
    expect(zoneButton('SILVER')).not.toHaveFocus();
    expect(document.body).toHaveFocus();
  });

  it('calls onSelect with the zone id when a zone is clicked', async () => {
    const onSelect = vi.fn();
    render(<ZoneMap zones={ZONES} onSelect={onSelect} />);
    await userEvent.click(zoneButton('GOLD'));
    expect(onSelect).toHaveBeenCalledWith(ZONES[1]?.id);
  });

  it('marks the selected zone as pressed', () => {
    render(<ZoneMap zones={ZONES} selectedId={ZONES[0]?.id} onSelect={vi.fn()} />);
    expect(zoneButton('VIP')).toHaveAttribute('aria-pressed', 'true');
    expect(zoneButton('GOLD')).toHaveAttribute('aria-pressed', 'false');
  });
});
