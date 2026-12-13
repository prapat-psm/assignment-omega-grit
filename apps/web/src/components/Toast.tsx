'use client';

import { clsx } from 'clsx';

export type ToastTone = 'info' | 'danger' | 'success';

export type ToastProps = { tone: ToastTone; message: string; onClose: () => void };

/**
 * Short message pinned to the top of the screen (DESIGN.md §4). Danger interrupts the screen
 * reader (role="alert"); info and success wait their turn (role="status").
 */
export function Toast({ tone, message, onClose }: ToastProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-20 flex justify-center px-4">
      <div
        role={tone === 'danger' ? 'alert' : 'status'}
        className={clsx(
          'pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-control border bg-surface-2 py-2 pr-2 pl-4 text-sm',
          tone === 'danger' && 'border-danger text-text',
          tone === 'success' && 'border-success text-text',
          tone === 'info' && 'border-border text-text',
        )}
      >
        <span className="flex-1">{message}</span>
        <button
          type="button"
          aria-label="ปิดข้อความ"
          onClick={onClose}
          className="flex size-11 shrink-0 items-center justify-center rounded-control text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-primary"
        >
          <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor">
            <path d="M4 4l8 8M12 4l-8 8" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
