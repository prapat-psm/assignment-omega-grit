'use client';

import { formatSatang, type ContactInfo, type Hold } from '@omega/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Countdown } from '@/components/Countdown';
import { ExpiredSheet } from '@/components/ExpiredSheet';
import { OrderSummary } from '@/components/OrderSummary';
import { StickyBar } from '@/components/StickyBar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { clientApi } from '@/lib/api';
import { closedHoldPath, seatMapPath } from '@/lib/checkout';
import {
  clearContact,
  loadContact,
  loadHoldOutcome,
  saveContact,
  saveHoldOutcome,
} from '@/lib/checkout-storage';
import { contactResolver, type ContactFormValues } from '@/lib/contact-form';

const EMPTY: ContactFormValues = { customerName: '', email: '', phone: '' };

/** Client part of screen 4: the form, the timer and the way back to the seat map. `children` opens <main>. */
export function CheckoutStep({ hold, children }: { hold: Hold; children?: ReactNode }) {
  const router = useRouter();
  // Validate on submit, then re-check each field as it changes (RHF default reValidateMode).
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormValues, unknown, ContactInfo>({
    resolver: contactResolver,
    defaultValues: EMPTY,
  });
  const [expired, setExpired] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // Browser back to a hold that is paid or given back: leave, never show its form again.
  // Effects re-run each time Next shows this kept-alive page again, not only on first mount.
  useEffect(() => {
    const outcome = loadHoldOutcome(hold.holdId);
    if (outcome) router.replace(closedHoldPath(hold, outcome));
  }, [hold, router]);

  // Back from payment ("แก้ไข"): put what they typed back. Storage exists only in the browser.
  useEffect(() => {
    const saved = loadContact(hold.holdId);
    if (saved) reset(saved);
  }, [hold.holdId, reset]);

  /** Only valid, trimmed data gets here; RHF has already focused the first invalid field otherwise. */
  function submit(contact: ContactInfo) {
    saveContact(hold.holdId, contact);
    router.push(`/checkout/${hold.holdId}/payment`);
  }

  // Register in screen order: RHF focuses the first invalid field in registration order.
  const name = register('customerName');
  const email = register('email');
  const phone = register('phone');

  /** Free the seats now instead of blocking them (and other buyers) for the rest of 10 minutes. */
  async function changeSeats() {
    setLeaving(true);
    clearContact(hold.holdId);
    saveHoldOutcome(hold.holdId, { kind: 'released' });
    // If it fails (offline) the hold still expires by itself: go back anyway.
    await clientApi.del(`/holds/${hold.holdId}`).catch(() => undefined);
    router.push(seatMapPath(hold));
  }

  return (
    <>
      <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-4 px-4 py-3">
        {children}
        <Countdown
          expiresAt={hold.expiresAt}
          serverNow={hold.serverNow}
          onExpire={() => {
            // The hold is dead: the typed contact data has no use left in the browser.
            clearContact(hold.holdId);
            setExpired(true);
          }}
        />
        <OrderSummary hold={hold} />
        <button
          type="button"
          onClick={() => void changeSeats()}
          disabled={leaving}
          className="flex min-h-11 items-center gap-1 self-start text-sm text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span aria-hidden>←</span>
          เปลี่ยนที่นั่ง
        </button>
        <form
          id="contact-form"
          noValidate
          onSubmit={(e) => void handleSubmit(submit)(e)}
          className="flex flex-col gap-4"
        >
          <Input
            label="ชื่อ-นามสกุล"
            autoComplete="name"
            {...name}
            error={errors.customerName?.message}
          />
          <Input
            label="อีเมล"
            type="email"
            autoComplete="email"
            {...email}
            error={errors.email?.message}
          />
          <Input
            label="เบอร์โทรศัพท์"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="0812345678"
            {...phone}
            onChange={(e) => {
              e.target.value = e.target.value.replace(/\D/g, '');
              return phone.onChange(e);
            }}
            error={errors.phone?.message}
          />
        </form>
      </main>
      <StickyBar width="narrow">
        <span className="text-h2 font-semibold tabular-nums">{formatSatang(hold.totalSatang)}</span>
        <Button
          type="submit"
          form="contact-form"
          className="enabled:shadow-glow"
          disabled={expired || leaving}
        >
          ถัดไป: ชำระเงิน
        </Button>
      </StickyBar>
      {expired && <ExpiredSheet href={seatMapPath(hold)} />}
    </>
  );
}
