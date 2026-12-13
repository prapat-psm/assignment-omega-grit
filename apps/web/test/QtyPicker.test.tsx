import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { QtyPicker } from '@/components/QtyPicker';

const minus = () => screen.getByRole('button', { name: 'ลดจำนวนบัตร' });
const plus = () => screen.getByRole('button', { name: 'เพิ่มจำนวนบัตร' });

describe('QtyPicker', () => {
  it('shows the value and the per-booking limit', () => {
    render(<QtyPicker value={2} max={10} onChange={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('2');
    expect(screen.getByText('สูงสุด 6 ใบต่อการจอง')).toBeInTheDocument();
  });

  it('steps up and down by one', async () => {
    const onChange = vi.fn();
    render(<QtyPicker value={2} max={10} onChange={onChange} />);
    await userEvent.click(plus());
    await userEvent.click(minus());
    expect(onChange.mock.calls).toEqual([[3], [1]]);
  });

  it('cannot go below 1', async () => {
    const onChange = vi.fn();
    render(<QtyPicker value={1} max={10} onChange={onChange} />);
    expect(minus()).toBeDisabled();
    await userEvent.click(minus());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('cannot go above max', async () => {
    const onChange = vi.fn();
    render(<QtyPicker value={3} max={3} onChange={onChange} />);
    expect(plus()).toBeDisabled();
    await userEvent.click(plus());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('never allows more than 6 even when more seats are free', () => {
    render(<QtyPicker value={6} max={28} onChange={vi.fn()} />);
    expect(plus()).toBeDisabled();
  });
});
