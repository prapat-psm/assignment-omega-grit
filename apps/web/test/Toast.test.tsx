import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Toast } from '@/components/Toast';

describe('Toast', () => {
  it('announces a danger message right away and can be dismissed', async () => {
    const onClose = vi.fn();
    render(<Toast tone="danger" message="ที่นั่ง A5 เพิ่งถูกจอง" onClose={onClose} />);
    expect(screen.getByRole('alert')).toHaveTextContent('ที่นั่ง A5 เพิ่งถูกจอง');
    await userEvent.click(screen.getByRole('button', { name: 'ปิดข้อความ' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('announces info politely', () => {
    render(<Toast tone="info" message="โหลดผังที่นั่งใหม่แล้ว" onClose={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('โหลดผังที่นั่งใหม่แล้ว');
  });
});
