import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Input } from '@/components/ui/Input';

describe('Input', () => {
  it('is reachable by its label', async () => {
    render(<Input label="ชื่อ-นามสกุล" name="customerName" />);
    const input = screen.getByLabelText('ชื่อ-นามสกุล');
    await userEvent.type(input, 'สมชาย');
    expect(input).toHaveValue('สมชาย');
  });

  it('without error: not invalid and no alert', () => {
    render(<Input label="อีเมล" name="email" />);
    expect(screen.getByLabelText('อีเมล')).toHaveAttribute('aria-invalid', 'false');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('with error: aria-invalid, message linked by aria-describedby', () => {
    render(<Input label="เบอร์โทร" name="phone" error="เบอร์โทรต้องขึ้นต้นด้วย 0" />);
    const input = screen.getByLabelText('เบอร์โทร');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('เบอร์โทรต้องขึ้นต้นด้วย 0');
    expect(screen.getByRole('alert')).toHaveTextContent('เบอร์โทรต้องขึ้นต้นด้วย 0');
  });

  it('two inputs get different ids', () => {
    render(
      <>
        <Input label="ก" />
        <Input label="ข" />
      </>,
    );
    expect(screen.getByLabelText('ก').id).not.toBe(screen.getByLabelText('ข').id);
  });

  it('passes ref to the <input> (react-hook-form register needs it to focus errors)', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Input label="อีเมล" ref={ref} />);
    expect(ref.current).toBe(screen.getByLabelText('อีเมล'));
  });
});
