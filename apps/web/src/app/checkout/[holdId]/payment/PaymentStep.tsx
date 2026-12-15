'use client';

import {
  formatSatang,
  maskEmail,
  maskPhone,
  type Booking,
  type ContactInfo,
  type Hold,
  type PaymentMethod,
} from '@omega/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Countdown } from '@/components/Countdown';
import { ExpiredSheet } from '@/components/ExpiredSheet';
import { MockBanner } from '@/components/MockBanner';
import { OrderSummary } from '@/components/OrderSummary';
import { PaymentMethodPicker } from '@/components/PaymentMethodPicker';
import { PaymentSkeleton } from '@/components/PaymentSkeleton';
import { StickyBar } from '@/components/StickyBar';
import { Toast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { ApiClientError, clientApi } from '@/lib/api';
import { closedHoldPath, seatMapPath } from '@/lib/checkout';
import {
  clearContact,
  loadContact,
  loadHoldOutcome,
  saveHoldOutcome,
} from '@/lib/checkout-storage';

/** Fake gateway time, so the demo looks like a real payment step (spec §12.2). */
export const MOCK_PROCESSING_MS = 1_500;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const MAIN = 'mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-4 px-4 py-3';

/** Client part of screen 4b: pick a mock method, "pay", then POST /bookings. */
export function PaymentStep({ hold }: { hold: Hold }) {
  const router = useRouter();
  const checkoutPath = `/checkout/${hold.holdId}`;
  const [contact, setContact] = useState<ContactInfo | null>(null);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [paying, setPaying] = useState(false);
  const [expired, setExpired] = useState(false);
  const [failed, setFailed] = useState(false);
  // Clicks faster than React re-renders the disabled button still land here: one POST only.
  const payingRef = useRef(false);

  // Paid or given back already (browser back): leave. Else, opened in a new tab or after
  // storage was cleared: no contact ➝ back to the form.
  useEffect(() => {
    const outcome = loadHoldOutcome(hold.holdId);
    if (outcome) {
      router.replace(closedHoldPath(hold, outcome));
      return;
    }
    const saved = loadContact(hold.holdId);
    if (saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of browser storage after mount
      setContact(saved);
    } else {
      router.replace(checkoutPath);
    }
  }, [hold, checkoutPath, router]);

  /** The hold is dead: show the sheet and drop the contact data it no longer needs. */
  function expire() {
    clearContact(hold.holdId);
    setExpired(true);
  }

  async function pay() {
    if (!contact || !method || payingRef.current) return;
    payingRef.current = true;
    setPaying(true);
    setFailed(false);
    await sleep(MOCK_PROCESSING_MS);
    try {
      const booking = await clientApi.post<Booking>('/bookings', {
        holdId: hold.holdId,
        ...contact,
        paymentMethod: method,
      });
      clearContact(hold.holdId);
      saveHoldOutcome(hold.holdId, { kind: 'booked', code: booking.code });
      router.replace(`/bookings/${booking.code}`);
    } catch (err) {
      payingRef.current = false;
      setPaying(false);
      if (err instanceof ApiClientError && err.code === 'HOLD_EXPIRED') {
        expire();
      } else if (err instanceof ApiClientError && err.code === 'VALIDATION') {
        // Saved contact no longer passes the API: let them fix it on the form.
        router.replace(checkoutPath);
      } else {
        // 5xx or offline. Safe to press again: POST /bookings is idempotent per hold.
        setFailed(true);
      }
    }
  }

  // Same skeleton as loading.tsx until the contact is read from the browser: no extra step.
  if (!contact) return <PaymentSkeleton />;

  return (
    <>
      <main className={MAIN}>
        <header className="flex items-center justify-between gap-3">
          <h1 className="text-h1 font-semibold">ชำระเงิน</h1>
          <Countdown
            variant="pill"
            expiresAt={hold.expiresAt}
            serverNow={hold.serverNow}
            onExpire={expire}
          />
        </header>
        <MockBanner />
        <OrderSummary hold={hold}>
          <div className="flex items-start justify-between gap-3 text-sm">
            <p className="text-text-muted">
              {contact.customerName} · {maskEmail(contact.email)} · {maskPhone(contact.phone)}
            </p>
            <Link
              href={checkoutPath}
              className="shrink-0 text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
            >
              แก้ไข
            </Link>
          </div>
        </OrderSummary>
        <PaymentMethodPicker value={method} onChange={setMethod} disabled={paying} />
        {failed && (
          <Toast tone="danger" message="ระบบขัดข้อง ลองใหม่อีกครั้ง" onClose={() => setFailed(false)} />
        )}
      </main>
      <StickyBar width="narrow">
        <Button
          className="w-full enabled:shadow-glow"
          disabled={!method || expired}
          loading={paying}
          onClick={() => void pay()}
        >
          {paying ? 'กำลังชำระเงิน…' : `ชำระเงิน ${formatSatang(hold.totalSatang)} (จำลอง)`}
        </Button>
      </StickyBar>
      {paying && (
        <div
          role="status"
          className="fixed inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-bg/80"
        >
          <span
            aria-hidden
            className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent motion-reduce:animate-none"
          />
          <p className="font-semibold">กำลังชำระเงิน…</p>
        </div>
      )}
      {expired && <ExpiredSheet href={seatMapPath(hold)} />}
    </>
  );
}
