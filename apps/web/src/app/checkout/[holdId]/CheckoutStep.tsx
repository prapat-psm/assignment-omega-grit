'use client';

import { ContactInfo, formatSatang, type Hold } from '@omega/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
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

type Field = keyof ContactInfo;
type Errors = Partial<Record<Field, string>>;

/** Thai copy per field; the shared schema's own messages are English for the API. */
const MESSAGES: Record<Field, string> = {
  customerName: 'กรอกชื่อ-นามสกุล',
  email: 'อีเมลไม่ถูกต้อง',
  phone: 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก',
};

const EMPTY: ContactInfo = { customerName: '', email: '', phone: '' };

/** Client part of screen 4: the form, the timer and the way back to the seat map. */
export function CheckoutStep({ hold }: { hold: Hold }) {
  const router = useRouter();
  const [contact, setContact] = useState<ContactInfo>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of browser storage after mount
    if (saved) setContact(saved);
  }, [hold.holdId]);

  /** Update one field and drop its error: the message is about what was there before. */
  const set = (field: Field) => (value: string) => {
    setContact((c) => ({ ...c, [field]: value }));
    setErrors((e) => (e[field] ? { ...e, [field]: undefined } : e));
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = ContactInfo.safeParse(contact);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues)
        next[issue.path[0] as Field] = MESSAGES[issue.path[0] as Field];
      setErrors(next);
      return;
    }
    setErrors({});
    saveContact(hold.holdId, parsed.data);
    router.push(`/checkout/${hold.holdId}/payment`);
  }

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
      <form id="contact-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Input
          label="ชื่อ-นามสกุล"
          autoComplete="name"
          value={contact.customerName}
          onChange={(e) => set('customerName')(e.target.value)}
          error={errors.customerName}
        />
        <Input
          label="อีเมล"
          type="email"
          autoComplete="email"
          value={contact.email}
          onChange={(e) => set('email')(e.target.value)}
          error={errors.email}
        />
        <Input
          label="เบอร์โทรศัพท์"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="0812345678"
          value={contact.phone}
          onChange={(e) => set('phone')(e.target.value.replace(/\D/g, ''))}
          error={errors.phone}
        />
      </form>
      <StickyBar>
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
