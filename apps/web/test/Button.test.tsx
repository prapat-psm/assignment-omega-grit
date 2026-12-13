import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/Button';

describe('Button', () => {
  it('calls onClick when pressed', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>จองเลย</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'จองเลย' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('defaults to type="button" so it never submits a form by accident', () => {
    render(<Button>ตกลง</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('uses the primary token by default', () => {
    render(<Button>ตกลง</Button>);
    expect(screen.getByRole('button')).toHaveClass('bg-primary', 'text-primary-fg');
  });

  it.each([
    ['secondary', 'bg-surface-2'],
    ['ghost', 'bg-transparent'],
  ] as const)('variant %s uses %s', (variant, cls) => {
    render(<Button variant={variant}>ตกลง</Button>);
    expect(screen.getByRole('button')).toHaveClass(cls);
  });

  it('loading: disabled, aria-busy, keeps its label and ignores clicks', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        ชำระเงิน
      </Button>,
    );
    const btn = screen.getByRole('button', { name: /ชำระเงิน/ });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('disabled ignores clicks', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        ตกลง
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });
});
