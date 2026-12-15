import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ComponentGallery } from './ComponentGallery';
import { Section } from './Section';

export const metadata: Metadata = {
  title: 'UI preview · Omega Concert',
  robots: { index: false },
};

// Full class names (not built from strings) so Tailwind can find them.
const colors = [
  { token: 'bg', cls: 'bg-bg' },
  { token: 'surface', cls: 'bg-surface' },
  { token: 'surface-2', cls: 'bg-surface-2' },
  { token: 'border', cls: 'bg-border' },
  { token: 'text', cls: 'bg-text' },
  { token: 'text-muted', cls: 'bg-text-muted' },
  { token: 'primary', cls: 'bg-primary' },
  { token: 'primary-fg', cls: 'bg-primary-fg' },
  { token: 'success', cls: 'bg-success' },
  { token: 'warning', cls: 'bg-warning' },
  { token: 'danger', cls: 'bg-danger' },
  { token: 'zone-vip', cls: 'bg-zone-vip' },
  { token: 'zone-gold', cls: 'bg-zone-gold' },
  { token: 'zone-silver', cls: 'bg-zone-silver' },
  { token: 'seat-booked', cls: 'bg-seat-booked' },
];

/** Design system preview: tokens, primitives and every component, at 375 / 768 / 1440 px. */
export default function UiPreviewPage() {
  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-4 py-6">
      <header>
        <h1 className="text-display font-bold">Design system</h1>
        <p className="text-text-muted">Night stage · token จาก globals.css</p>
      </header>

      <Section title="สี">
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {colors.map((c) => (
            <li key={c.token} className="flex flex-col gap-1">
              <span className={`h-12 rounded-control border border-border ${c.cls}`} />
              <code className="text-xs text-text-muted">{c.token}</code>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="ตัวอักษร">
        <p className="text-display font-bold">Display 28 · คอนเสิร์ตปีใหม่</p>
        <p className="text-h1 font-semibold">H1 22 · เลือกโซน</p>
        <p className="text-h2 font-semibold">H2 18 · ผังที่นั่ง</p>
        <p className="text-base">Body 16 · กรุณาเลือกที่นั่งภายใน 10 นาที</p>
        <p className="text-sm text-text-muted">Small 14 · ส. 19 ธ.ค. 2026 · 19:00</p>
        <p className="text-xs text-text-muted">Caption 12 · ราคารวมภาษีแล้ว</p>
        <p className="text-2xl font-bold tabular-nums">฿6,500 · 09:59</p>
      </Section>

      <Section title="Radius">
        <div className="flex flex-wrap gap-3">
          <div className="flex size-20 items-center justify-center rounded-control bg-surface-2 text-xs">
            control 12
          </div>
          <div className="flex size-20 items-center justify-center rounded-card bg-surface-2 text-xs">
            card 16
          </div>
          <div className="flex size-20 items-center justify-center rounded-sheet bg-surface-2 text-xs">
            sheet 24
          </div>
          <div className="flex size-8 items-center justify-center rounded-seat bg-surface-2 text-xs">
            5
          </div>
        </div>
      </Section>

      <Section title="Button">
        <div className="flex flex-wrap gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button loading>กำลังจอง</Button>
          <Button disabled>Disabled</Button>
          <Button className="w-full shadow-glow">ยืนยัน 2 ที่นั่ง ฿13,000</Button>
        </div>
      </Section>

      <Section title="Input">
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="ชื่อ-นามสกุล" name="customerName" placeholder="สมชาย ใจดี" />
          <Input
            label="เบอร์โทร"
            name="phone"
            inputMode="tel"
            defaultValue="12345"
            error="เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9-10 หลัก"
          />
        </div>
      </Section>

      {/* Countdown reads the device clock: render the gallery per visit, not at build time. */}
      <Suspense>
        <ComponentGallery />
      </Suspense>
    </main>
  );
}
