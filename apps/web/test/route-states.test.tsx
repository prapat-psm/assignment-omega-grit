import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ErrorPage from '@/app/error';
import GlobalError from '@/app/global-error';
import Loading from '@/app/(home)/loading';
import NotFound from '@/app/not-found';

describe('error.tsx', () => {
  it('shows a human message and "ลองใหม่" calls retry()', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const retry = vi.fn();
    render(<ErrorPage error={new Error('fetch failed')} retry={retry} reset={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'โหลดข้อมูลไม่สำเร็จ' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'ลองใหม่' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('never shows the raw error message to the user', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorPage error={new Error('ECONNREFUSED 10.0.0.1:4000')} retry={vi.fn()} reset={vi.fn()} />,
    );
    expect(screen.queryByText(/ECONNREFUSED/)).not.toBeInTheDocument();
  });
});

describe('not-found.tsx', () => {
  it('says not found and links back home', () => {
    render(<NotFound />);
    expect(screen.getByRole('heading', { name: 'ไม่พบหน้าที่ต้องการ' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'กลับหน้าแรก' })).toHaveAttribute('href', '/');
  });
});

describe('loading.tsx', () => {
  it('shows 3 skeleton cards with an accessible busy status', () => {
    render(<Loading />);
    const status = screen.getByRole('status', { name: 'กำลังโหลด' });
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status.querySelectorAll('[data-skeleton]')).toHaveLength(3);
  });
});

describe('global-error.tsx', () => {
  it('renders its own document with the same Thai message and retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const retry = vi.fn();
    // console.error is muted: jsdom warns about <html> nested in the test container.
    render(<GlobalError error={new Error('layout crashed')} retry={retry} reset={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'โหลดข้อมูลไม่สำเร็จ' })).toBeInTheDocument();
    expect(screen.queryByText(/layout crashed/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'ลองใหม่' }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
