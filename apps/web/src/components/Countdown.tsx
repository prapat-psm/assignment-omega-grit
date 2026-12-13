'use client';

import { HOLD_TTL_MS } from '@omega/shared';
import { clsx } from 'clsx';
import { useEffect, useRef, useState } from 'react';

export type CountdownProps = {
  /** Hold end time from the API. */
  expiresAt: string;
  /** API clock at the time of the response: used to cancel out a wrong device clock. */
  serverNow: string;
  /** Called once when the time reaches 0. */
  onExpire: () => void;
  /** `card` = big timer on checkout (screen 4), `pill` = small timer in the top bar (screen 4b). */
  variant?: 'card' | 'pill';
};

type Tone = 'normal' | 'warning' | 'expired';

const TICK_MS = 250;
const WARNING_MS = 60_000;
const pad2 = (n: number) => String(n).padStart(2, '0');

function mmss(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
}

const toneOf = (ms: number): Tone => (ms <= 0 ? 'expired' : ms < WARNING_MS ? 'warning' : 'normal');

/**
 * Time left on a seat hold (DESIGN.md §4). The device clock can be minutes off, so the offset
 * between the API clock (`serverNow`) and this device is taken once at mount and every tick
 * uses `Date.now() + offset` as "server time now" (Review Focus 6).
 */
export function Countdown({ expiresAt, serverNow, onExpire, variant = 'card' }: CountdownProps) {
  const [offset] = useState(() => Date.parse(serverNow) - Date.now());
  const left = () => Math.max(0, Date.parse(expiresAt) - (Date.now() + offset));
  const [ms, setMs] = useState(left);
  const fired = useRef(false);
  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  });

  useEffect(() => {
    const tick = () => {
      const now = left();
      setMs(now);
      if (now === 0 && !fired.current) {
        fired.current = true;
        clearInterval(id);
        onExpireRef.current();
      }
    };
    const id = setInterval(tick, TICK_MS);
    tick();
    return () => clearInterval(id);
    // `left` only reads expiresAt and offset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt, offset]);

  const tone = toneOf(ms);
  const minutesLeft = Math.ceil(ms / 60_000);
  const time = (
    <span
      role="timer"
      data-tone={tone}
      // The first render on the server uses the server's clock; the client corrects it.
      suppressHydrationWarning
      className={clsx(
        'font-semibold tabular-nums',
        tone === 'normal' && 'text-text',
        tone === 'warning' && 'text-warning',
        tone === 'expired' && 'text-danger',
      )}
    >
      {mmss(ms)}
    </span>
  );
  const announce = (
    <span className="sr-only" aria-live="polite" suppressHydrationWarning>
      {tone === 'expired' ? 'หมดเวลาจองที่นั่ง' : `เหลือเวลา ${minutesLeft} นาที`}
    </span>
  );

  if (variant === 'pill') {
    return (
      <div
        className={clsx(
          'flex items-center gap-1.5 rounded-full border bg-surface-2 px-3 py-1 text-sm',
          tone === 'normal'
            ? 'border-border'
            : tone === 'warning'
              ? 'border-warning'
              : 'border-danger',
        )}
      >
        <ClockIcon />
        {time}
        {announce}
      </div>
    );
  }

  return (
    <section
      aria-label="เวลาที่ล็อกที่นั่งไว้"
      className={clsx(
        'flex flex-col gap-3 rounded-card border bg-surface p-4',
        tone === 'normal'
          ? 'border-border'
          : tone === 'warning'
            ? 'border-warning'
            : 'border-danger',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-text-muted">
          <ClockIcon />
          ล็อกที่นั่งไว้ให้คุณ
        </p>
        <span className="text-display">{time}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <div
          suppressHydrationWarning
          className={clsx(
            'h-full rounded-full',
            tone === 'normal' ? 'bg-primary' : tone === 'warning' ? 'bg-warning' : 'bg-danger',
          )}
          style={{ width: `${Math.min(100, (ms / HOLD_TTL_MS) * 100)}%` }}
        />
      </div>
      {announce}
    </section>
  );
}

function ClockIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor">
      <circle cx="8" cy="8" r="6.5" strokeWidth="1.5" />
      <path d="M8 4.5V8l2.5 1.5" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
