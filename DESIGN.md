# DESIGN.md

กติกาสำหรับ AI (และคน) ที่แตะ UI ของโปรเจกต์นี้ **อ่านไฟล์นี้ก่อนสร้างหรือแก้หน้าจอหรือ component ทุกครั้ง**
ถ้ามีอะไรขัดกับไฟล์นี้ ให้หยุดแล้วถามก่อน อย่าเดาเอง

## 1. Source of truth (เรียงตามลำดับความสำคัญ)

1. `docs/superpowers/specs/2026-12-11-concert-booking-design.md`: ระบบต้องทำอะไร
2. **DESIGN.md (ไฟล์นี้)**: UI ต้องหน้าตาและพฤติกรรมแบบไหน และขอบเขตที่ AI ทำได้
3. **Figma** [concert - ecent](https://www.figma.com/design/Wn3TJsxdQKZSCvSjhtx7xQ/concert---ecent) หน้า **"new one"**: หน้าตาของทุกหน้าและทุก state (หน้า "old one" เลิกใช้แล้ว)
4. `apps/web/src/app/globals.css`: ค่า token จริงที่โค้ดใช้ (ค่าตรงกับ `docs/design/design-prompts.md` §1)
5. `docs/superpowers/plans/2026-12-11-concert-booking.md`: ชื่อไฟล์, ชื่อ component และ interface

ถ้า Figma กับไฟล์นี้ไม่ตรงกัน ให้ยึดไฟล์นี้ แล้วแจ้งให้แก้ Figma

## 2. Scope

### ทำ (in scope)
6 หน้าตาม flow นี้ + หน้าระบบ

| # | Route | หน้าที่ | Figma frame |
|---|---|---|---|
| 1 | `/` | รายการ event | `1.` `1a` loading `1b` empty + desktop |
| 2 | `/events/[slug]` | รายละเอียด + ผังโซน + จำนวนบัตร (1–6) | `2a` ยังไม่เลือกโซน `2b` เลือกแล้ว `2c` loading + desktop |
| 3 | `/events/[slug]/zones/[zoneId]?qty=N` | ผังที่นั่ง + realtime | `3.` `3a` ที่นั่งถูกแย่ง `3b` กำลังล็อก `3c` loading + desktop |
| 4 | `/checkout/[holdId]` | countdown + ฟอร์มผู้จอง | `4.` `4a` กรอกผิด + <60s `4c` หมดเวลา + desktop |
| 4b | `/checkout/[holdId]/payment` | **จ่ายเงินจำลอง** = ยืนยันที่นั่งขั้นสุดท้าย | `4b` `4b-1` กำลังชำระ `4b-2` หมดเวลา + desktop |
| 5 | `/bookings/[code]` | สำเร็จ + e-ticket QR | `5.` + desktop |

หน้าระบบ (Next.js file conventions, มีในโค้ดแล้ว · Figma: `0a` 404, `0b` Error)

| ไฟล์ | ใช้เมื่อ | ข้อความ |
|---|---|---|
| `app/(home)/loading.tsx` | โหลดข้อมูลฝั่ง server | header + หัวข้อ + skeleton การ์ด 3 ใบ (`role="status"`, `aria-busy`) · หน้าอื่นมี `loading.tsx` ของตัวเอง (§7) |
| `app/not-found.tsx` | 404: ไม่มี event/โซน, `notFound()` | `ไม่พบหน้าที่ต้องการ` + ปุ่ม `กลับหน้าแรก` |
| `app/error.tsx` | API 5xx / เน็ตหลุดตอน render | `โหลดข้อมูลไม่สำเร็จ` + ปุ่ม `ลองใหม่` |
| `app/global-error.tsx` | layout พังทั้งแอป | เหมือน `error.tsx` |
| `app/dev/ui/page.tsx` | ดู token + ทุก component ใน `components/` ด้วยข้อมูลตัวอย่าง (dev เท่านั้น, `noindex`) | - |

### ห้ามทำ (out of scope): ห้ามเพิ่มแม้จะดูดี
- Login, สมัครสมาชิก, โปรไฟล์, "ตั๋วของฉัน", admin UI
- Payment จริง, เก็บเลขบัตร, เชื่อม gateway, โลโก้ Visa/Mastercard/ธนาคาร
- Light mode / theme switcher, i18n, หน้า marketing, footer ยาวๆ
- ชื่อศิลปิน/โลโก้/โปสเตอร์ของจริง (ใช้ของสมมติ)
- หน้าหรือ route ใหม่นอกจากตารางข้างบน ถ้าต้องการให้ถามก่อน

## 3. Design tokens: ใช้เท่านั้น ห้าม hardcode

Token อยู่ใน `apps/web/src/app/globals.css` (`@theme` ของ Tailwind v4) ทุกตัวกลายเป็น utility ให้ใช้ชื่อตรงๆ

| กลุ่ม | Utility ที่ใช้ได้ |
|---|---|
| สี | `bg` `surface` `surface-2` `border` `text` `text-muted` `primary` (#E11D63) `primary-fg` `success` `warning` `danger` `zone-vip` `zone-gold` `zone-silver` `seat-booked` เช่น `bg-surface text-text-muted border-border` |
| Radius | `rounded-control` 12 · `rounded-card` 16 · `rounded-sheet` 24 · `rounded-seat` 6 |
| Glow | `shadow-glow` เฉพาะ CTA หลัก |
| ตัวอักษร | `text-display` 28/34 · `text-h1` 22/28 · `text-h2` 18/24 · `text-base` 16 · `text-sm` 14 · `text-xs` 12 |

- ✅ `className="rounded-card bg-surface text-text border-border"`
- ❌ `className="bg-[#151520] rounded-[16px]"`, `style={{ color: '#fff' }}`, สี Tailwind default (`bg-pink-500`, `text-gray-400`)
- สีของโซนมาจาก `zone.color` ใน API เท่านั้น (ส่งเข้า component เป็น CSS variable หรือ inline `style` ได้เฉพาะกรณีนี้)
- Spacing ใช้ scale ของ Tailwind (4px grid)
- Font: IBM Plex Sans Thai ผ่าน `next/font/google` (`--font-plex-thai`) โหลดน้ำหนัก **400 / 600 / 700** เท่านั้น
  ถ้า Figma ใช้ Medium (500) ให้ใช้ `font-semibold` แทน · ราคาและเวลาใช้ `tabular-nums`
- ห้ามใช้ drop shadow; glow ใช้ได้เฉพาะ CTA หลัก

## 4. Components

ใช้ของที่มีก่อน ถ้าไม่มีให้สร้างใน `apps/web/src/components/` (1 component ต่อ 1 ไฟล์, PascalCase)
ตัวพื้นฐาน (ปุ่ม, input) อยู่ใน `components/ui/`

| Component | สถานะ | ใช้ที่ | หมายเหตุ |
|---|---|---|---|
| `ui/Button` | ✅ มีแล้ว | ทุกหน้า | `variant`: primary / secondary / ghost · `loading` = disabled + spinner + `aria-busy` |
| `ui/Input` | ✅ มีแล้ว | 4 | `label` อยู่บน, `error` อยู่ล่าง (`role="alert"`, `aria-invalid`) |
| `ui/Skeleton`, `SkeletonText` | ✅ มีแล้ว | ทุก loading | `SkeletonText` รับ text class จริง (`text-h2`, `text-sm`…) แถวจึงสูงเท่าบรรทัดจริง · `bar` = ความกว้างแท่ง |
| `EventCard` | ✅ มีแล้ว | 1 | default / sold out; skeleton อยู่ใน `app/(home)/loading.tsx` |
| `ZoneMap` | ✅ มีแล้ว | 2 | `Stage` บนสุด; เลือกแล้ว = กรอบขาว + check; โซนเต็ม = disabled |
| `Stage` | ✅ มีแล้ว | 2, 3 | ป้าย STAGE ของผังโซนและผังที่นั่ง: ขอบบนขาวเหมือนไฟเวที ไล่สีลง `surface-2` ตัวหนาสีขาว (contrast ≥ 5.8:1) · `size="zones"` สูง 48px (md 56px) · `size="seats"` สูง 32px · `aria-hidden` |
| `QtyPicker` | ✅ มีแล้ว | 2 | 1..min(6, ที่ว่าง) |
| `SeatMap`, `SeatButton`, `SeatGlyph` | ✅ มีแล้ว | 3 | 4 สถานะแยกด้วย**รูปร่าง**: กรอบ = ว่าง, ✓ = ที่เลือก, ลายทแยง = กำลังถูกจอง, ✕ = จองแล้ว · legend ใช้ `SeatGlyph` ตัวเดียวกับผัง |
| `StickyBar`, `StickyBarSkeleton` | ✅ มีแล้ว | 2, 3, 4, 4b | CTA หลัก 1 ปุ่มต่อหน้า · เป็น `<footer>` ต่อท้าย `<main>` (ไม่อยู่ข้างใน) พื้นหลังเต็มจอ เนื้อหาข้างในกว้างเท่า container: `width="page"` 1440px / `"narrow"` 640px (หน้า 4, 4b) |
| `Toast` | ✅ มีแล้ว | 3, 4, 4b | info / danger / success · ลอยบนสุด · ปุ่มปิด 44px |
| `Countdown` | ✅ มีแล้ว | 4, 4b | ใช้ `serverNow` ชดเชยนาฬิกาเครื่อง; < 60 วิ = warning; 0 = expired · `variant`: card (หน้า 4) / pill (หน้า 4b) |
| `ExpiredSheet` | ✅ มีแล้ว | 4, 4b | bottom sheet `หมดเวลาจองที่นั่ง` + ปุ่ม `เลือกที่นั่งใหม่` |
| `PaymentMethodPicker` | ✅ มีแล้ว | 4b | PromptPay / บัตร / Mobile banking (ทั้งหมดจำลอง) |
| `MockBanner` | ✅ มีแล้ว | 4b, 5 | `โหมดจำลอง · ไม่มีการตัดเงินจริง` ห้ามเอาออก |
| `TicketQr` | ✅ มีแล้ว | 4b, 5 | QR บนพื้นขาวเสมอ · ใส่ path (`/bookings/…`) แล้วจะกลายเป็น URL เต็มของเว็บ · หน้า 4b ใช้เป็น QR PromptPay ตัวอย่าง · กล่องเป็นสี่เหลี่ยมจัตุรัสเสมอ (ไม่ยืดตอน QR สร้างเสร็จ) |
| `OrderSummary`, `OrderSummarySkeleton` | ✅ มีแล้ว | 4, 4b | event, โซน, ที่นั่ง, ราคา × จำนวน, ค่าธรรมเนียม ฿0, รวม |
| `PaymentSkeleton` | ✅ มีแล้ว | 4b | skeleton หน้า 4b ใช้ทั้งใน `loading.tsx` และตอน `PaymentStep` รออ่านข้อมูลผู้จอง |

**Library ที่ใช้ได้:** Next.js, Tailwind, `qrcode`, `clsx` · **ห้ามเพิ่ม** UI kit (MUI, Chakra, Ant), animation lib, icon pack ใหญ่ โดยไม่ถามก่อน (ไอคอนใช้ inline SVG หรือ `lucide-react` ตัวเดียว)

## 5. Copy (ข้อความ)

- ภาษาไทยทั้งหมด; ชื่อโซน VIP/GOLD/SILVER และตัวเลขเป็นอักษรละติน
- ราคา: `formatSatang()` จาก `@omega/shared` ให้ผลเป็น `฿6,500` ห้าม format เอง
- วันที่: `formatEventDate()` (Asia/Bangkok) ให้ผลเป็น `ส. 20 ธ.ค. 2026 · 19:00`
- ข้อมูลส่วนตัวบนหน้า 4b/5 ต้อง mask: `so***@example.com`, `08*****678`
- ข้อมูลตัวอย่าง (Figma, test, seed ใช้ชุดเดียวกัน): `สมชาย ใจดี` · `somchai@example.com` · `0812345678` · ที่นั่ง `E5, E6` โซน GOLD · รหัส `OMG-7K2Q9X`
- ข้อความมาตรฐาน (ห้ามเปลี่ยนคำ):

| ที่ | ข้อความ |
|---|---|
| ที่นั่งถูกแย่ง (409) | `ที่นั่ง {seat} เพิ่งถูกจอง` (seat = ที่นั่งที่**เราเลือกไว้**แล้วหลุด) |
| 5xx ระหว่างทำรายการ | `ระบบขัดข้อง ลองใหม่อีกครั้ง` |
| หมดเวลา (410) | `หมดเวลาจองที่นั่ง` + ปุ่ม `เลือกที่นั่งใหม่` |
| CTA หน้า 2 / 3 / 4 | `เลือกที่นั่ง` / `ยืนยันที่นั่ง` / `ถัดไป: ชำระเงิน` |
| Pending หน้า 3 / 4b | `กำลังล็อกที่นั่ง…` / `กำลังชำระเงิน…` |
| โหมดจำลอง | `โหมดจำลอง · ไม่มีการตัดเงินจริง` |
| ปุ่มจ่าย | `ชำระเงิน {total} (จำลอง)` |
| สำเร็จ | `จองสำเร็จ!` + `ชำระผ่าน {method} (จำลอง)` |
| 404 | `ไม่พบหน้าที่ต้องการ` + `กลับหน้าแรก` |
| Error | `โหลดข้อมูลไม่สำเร็จ` + `ลองใหม่` |
| Empty หน้า 1 | `ยังไม่มีงานที่เปิดขาย` |

## 6. Layout + responsive

- Figma วาดที่ 390 (มือถือ) และ 1280 (desktop) แต่โค้ดต้อง **ตรวจที่ 375 ก่อน** แล้วดู 768, 1280 และ 1440 (เนื้อหา max-width 1440 จัดกึ่งกลาง)
- Cover หน้า 2 กว้างเต็มจอ (16:9 สูงสุด 420px) ส่วนปุ่มกลับและชื่องานอยู่ใน container 1440 · checkout (หน้า 4, 4b) กว้าง 640 · e-ticket (หน้า 5) กว้าง 480
- Padding ข้างจอ 16px · ปุ่ม ≥ 48px (`min-h-12`) · touch target ≥ 44px (ที่นั่ง 32px แต่เลื่อน/ซูมได้)
- Sticky bar สูง 72px (`min-h-18`) + `env(safe-area-inset-bottom)` · เป็น `<footer>` หลัง `<main>` พื้นหลังเต็มจอ
- ผังที่นั่งกว้างกว่าจอได้: scroll แนวนอนภายในกล่อง (`overflow-x-auto`) ห้ามทำให้ทั้งหน้า scroll แนวนอน
  มือถือเห็นประมาณ 7 ที่ต่อแถว มีเงาจางที่ขอบขวาบอกว่าเลื่อนได้ · desktop เห็นครบ 12 ที่ + การ์ดสรุปด้านขวา

## 7. ทุกหน้าต้องมี state ครบ

| State | ต้องมี | โค้ด / Figma |
|---|---|---|
| Loading | skeleton (ไม่ใช่ spinner เต็มจอ) ขนาด/ระยะเท่าหน้าจริง กัน layout shift (ตรวจที่ 375 และ 1440 ต้องไม่ขยับเกิน 1px) · ใช้ `ui/Skeleton` + `SkeletonText` + `StickyBarSkeleton` · 1 หน้า = skeleton ชั้นเดียว (หน้าที่มีหน้าลูกอยู่ใน route group `(home)`, `(event)`, `(form)`) | `app/(home)/loading.tsx` (หน้า 1, frame `1a`) · `events/[slug]/(event)/loading.tsx` (หน้า 2, `2c`) · `events/[slug]/zones/[zoneId]/loading.tsx` (หน้า 3, `3c`) · `checkout/[holdId]/(form)/loading.tsx` (หน้า 4) · `checkout/[holdId]/payment/loading.tsx` (หน้า 4b) · `bookings/[code]/loading.tsx` (หน้า 5) |
| Empty | ข้อความ + ทางไปต่อ | frame `1b` |
| Error | ข้อความภาษาคน + ปุ่มลองใหม่ (ห้ามโชว์ error code ดิบ) | `app/error.tsx` · frame `0b` |
| 404 | ข้อความ + ปุ่มกลับหน้าแรก | `app/not-found.tsx` · frame `0a` |
| 409 ที่นั่งถูกแย่ง | toast + refresh ผัง + เอาที่นั่งนั้นออกจากที่เลือก | `SeatStep.tsx` · frame `3a` |
| 410 หมดเวลา | sheet "หมดเวลาจองที่นั่ง" + ปุ่มกลับไปเลือกใหม่ | `ExpiredSheet` · frame `4c`, `4b-2` |
| Pending | ปุ่ม disabled + ข้อความกำลังทำ, กันกดซ้ำ (`Button loading`) | frame `3b`, `4b-1` |

## 8. Accessibility (บังคับ)

- Contrast ≥ 4.5:1 สำหรับตัวอักษร (สีใน token ผ่านแล้ว ห้ามทำชมพูให้สว่างขึ้นถ้าบนนั้นมีตัวอักษรขาว)
- ทุกที่นั่งเป็น `<button>` มี `aria-label` = `แถว {row} ที่นั่ง {n} {สถานะ}` (คำสถานะมาจาก `SEAT_STATE_LABEL`) และ `aria-pressed` เมื่อเลือกได้
- Focus ring 2px `primary` + offset 2px (`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`); ใช้คีย์บอร์ดได้ครบ flow
- Countdown มี `aria-live="polite"` (ประกาศทุกนาที ไม่ใช่ทุกวินาที)
- เคารพ `prefers-reduced-motion` (`motion-safe:` / `motion-reduce:`)

## 9. Figma board

- ใช้หน้า **"new one"** เท่านั้น แต่ละหน้าอยู่ **1 แถว** (1 Section) เรียงซ้ายไปขวา: มือถือ default → state ต่างๆ → desktop 1280
- Section จากบนลงล่าง: `0 · System pages` · `1 · รายการคอนเสิร์ต` · `2 · เลือกโซนและจำนวนบัตร` · `3 · ผังที่นั่ง` · `4 · กรอกข้อมูลผู้จอง` · `4b · ชำระเงินจำลอง` · `5 · จองสำเร็จ` · `Design system`
- ชื่อ frame: `{หน้า}{state}. {ชื่อ state} — {ชื่อหน้า}` เช่น `3a. State: ที่นั่ง E6 เพิ่งถูกจอง — Seat Map`
- ห้ามใส่ปุ่มสลับ state หรือป้าย `State:` ไว้ในหน้าจอ ให้แยกเป็น frame ของแต่ละ state
- Frame "Design Tokens", "Typography Scale", "Component Sheet" ต้องตรงกับ `globals.css` และตาราง §4
- Variables: collection **Omega tokens** (สี 15 + radius 4) ชื่อและค่าตรงกับ `@theme` มี code syntax `var(--color-…)` ถ้าแก้ token ต้องแก้ทั้ง `globals.css` และ collection นี้
- สีและ radius ของทุก layer ในหน้า "new one" ผูกกับ Omega tokens แล้ว ยกเว้น gradient, effect และค่าที่ไม่ตรง token (เช่น ภาพโปสเตอร์) ถ้าวาดของใหม่ให้เลือกจาก variable เท่านั้น
- Component จริงใน Figma: **Seat** (`state` = available / selected / held / booked / focus, text property `number`) = `SeatButton` / `SeatGlyph` ในโค้ด ทุกที่นั่งในหน้า 3, 3a, 3b, desktop, legend และ Component Sheet เป็น instance ของ Seat แล้ว
- ข้อควรระวัง: ตอนผูก variable ให้สีที่มี opacity (เช่น chip โซน, MockBanner, toast) Figma จะรีเซ็ต opacity เป็น 100% ต้องตั้งกลับเอง

## 10. วิธีทำงานของ AI ในโปรเจกต์นี้

1. อ่าน DESIGN.md + task ที่เกี่ยวข้องในแผนก่อนเริ่ม
2. ทำทีละหน้าหรือทีละ component ไม่แก้ไฟล์นอกเหนือจาก task
3. เขียน test ก่อน (Vitest + Testing Library) ตามที่แผนระบุ
4. ใช้ type จาก `@omega/shared` ห้ามสร้าง type ซ้ำในฝั่ง web
5. ไม่เพิ่ม dependency, route หรือ feature นอก scope โดยไม่ถาม
6. เมื่อเสร็จ ให้รายงานว่าตรวจที่ 375px แล้ว, ผ่าน checklist §11 แล้ว และ test ผ่าน

## 11. Definition of Done (UI)

- [ ] ใช้ token อย่างเดียว ไม่มีสี hex ใน component (`grep -rn "#[0-9A-Fa-f]\{6\}" apps/web/src/components` ต้องว่าง)
- [ ] ดูที่ 375 / 768 / 1280 แล้วไม่มี overflow แนวนอน
- [ ] State ใน §7 ครบตามที่หน้านั้นใช้ และตรงกับ frame ใน Figma
- [ ] สถานะที่นั่งดูเป็นภาพขาวดำแล้วยังแยกออก
- [ ] ข้อความตรงตาม §5
- [ ] `pnpm lint && pnpm typecheck && pnpm --filter @omega/web test` ผ่าน
