'use client';

import type { PaymentMethod } from '@omega/shared';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { paymentMethodLabel } from '@/lib/checkout';
import { TicketQr } from './TicketQr';

export type PaymentMethodPickerProps = {
  value: PaymentMethod | null;
  onChange: (method: PaymentMethod) => void;
  disabled?: boolean;
};

const METHODS: { id: PaymentMethod; hint: string }[] = [
  { id: 'promptpay', hint: 'สแกน QR ด้วยแอปธนาคาร' },
  { id: 'card', hint: 'Visa / Mastercard / JCB' },
  { id: 'mobile_banking', hint: 'จ่ายผ่านแอปธนาคาร' },
];

/**
 * Screen 4b: three radio cards, all mock (DESIGN.md §4). Native radios keep keyboard and
 * screen reader behaviour for free. No real brand logos, no real card input.
 */
export function PaymentMethodPicker({ value, onChange, disabled }: PaymentMethodPickerProps) {
  return (
    <fieldset
      role="radiogroup"
      aria-labelledby="payment-method-legend"
      className="flex flex-col gap-3"
    >
      <legend id="payment-method-legend" className="mb-3 text-h2 font-semibold">
        เลือกวิธีชำระเงิน
      </legend>
      {METHODS.map(({ id, hint }) => {
        const checked = value === id;
        return (
          <div
            key={id}
            className={clsx(
              'rounded-card border-2 bg-surface',
              checked ? 'border-primary' : 'border-border',
            )}
          >
            <label className="flex min-h-14 cursor-pointer items-center gap-3 p-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary">
              <input
                type="radio"
                name="payment-method"
                value={id}
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(id)}
                className="size-5 accent-primary"
              />
              <span className="flex flex-col">
                <span className="font-semibold">{paymentMethodLabel(id)}</span>
                <span className="text-sm text-text-muted">{hint}</span>
              </span>
            </label>
            {checked && <div className="border-t border-border p-4">{DETAILS[id]}</div>}
          </div>
        );
      })}
    </fieldset>
  );
}

const DETAILS: Record<PaymentMethod, ReactNode> = {
  promptpay: (
    <div className="flex flex-col items-center gap-2">
      <TicketQr value="MOCK-PROMPTPAY-SAMPLE" label="QR PromptPay ตัวอย่าง" className="w-40" />
      <p className="text-sm text-text-muted">QR ตัวอย่าง (จำลอง)</p>
    </div>
  ),
  card: (
    <div className="grid grid-cols-2 gap-3">
      <SampleField label="หมายเลขบัตร (ตัวอย่าง)" value="4242 4242 4242 4242" wide />
      <SampleField label="วันหมดอายุ" value="12/28" />
      <SampleField label="CVV" value="•••" />
    </div>
  ),
  mobile_banking: (
    <ul className="flex justify-around gap-2">
      {['A', 'B', 'C', 'D'].map((bank) => (
        <li key={bank} className="flex flex-col items-center gap-1 text-xs text-text-muted">
          <span
            aria-hidden
            className="flex size-11 items-center justify-center rounded-full bg-surface-2 font-semibold text-text"
          >
            {bank}
          </span>
          <span>ธนาคาร {bank}</span>
        </li>
      ))}
    </ul>
  ),
};

function SampleField({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <label className={clsx('flex flex-col gap-1 text-sm text-text-muted', wide && 'col-span-2')}>
      {label}
      <input
        disabled
        value={value}
        readOnly
        className="min-h-12 rounded-control border border-border bg-surface-2 px-4 text-base text-text tabular-nums disabled:opacity-60"
      />
    </label>
  );
}
