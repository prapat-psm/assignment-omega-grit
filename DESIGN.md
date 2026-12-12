# DESIGN.md

กติกาสำหรับ AI (และคน) ที่แตะ UI ของโปรเจกต์นี้ **อ่านไฟล์นี้ก่อนสร้างหรือแก้หน้าจอหรือ component ทุกครั้ง**
ถ้ามีอะไรขัดกับไฟล์นี้ ให้หยุดแล้วถามก่อน อย่าเดาเอง

## 1. Source of truth (เรียงตามลำดับความสำคัญ)

1. `docs/superpowers/specs/2026-12-11-concert-booking-design.md`: ระบบต้องทำอะไร
2. **DESIGN.md (ไฟล์นี้)**: UI ต้องหน้าตาและพฤติกรรมแบบไหน และขอบเขตที่ AI ทำได้
3. `docs/design/design-prompts.md`: token รายละเอียด + prompt ของแต่ละหน้า
4. `docs/superpowers/plans/2026-12-11-concert-booking.md`: ชื่อไฟล์, ชื่อ component และ interface

## 2. Scope

### ทำ (in scope)
6 หน้าเท่านั้น ตาม flow นี้

| # | Route | หน้าที่ |
|---|---|---|
| 1 | `/` | รายการ event |
| 2 | `/events/[slug]` | รายละเอียด + ผังโซน + จำนวนบัตร (1–6) |
| 3 | `/events/[slug]/zones/[zoneId]?qty=N` | ผังที่นั่ง + realtime |
| 4 | `/checkout/[holdId]` | countdown + ฟอร์มผู้จอง |
| 4b | `/checkout/[holdId]/payment` | **จ่ายเงินจำลอง** = ยืนยันที่นั่งขั้นสุดท้าย |
| 5 | `/bookings/[code]` | สำเร็จ + e-ticket QR |

### ห้ามทำ (out of scope): ห้ามเพิ่มแม้จะดูดี
- Login, สมัครสมาชิก, โปรไฟล์, "ตั๋วของฉัน", admin UI
- Payment จริง, เก็บเลขบัตร, เชื่อม gateway, โลโก้ Visa/Mastercard/ธนาคาร
- Light mode / theme switcher, i18n, หน้า marketing, footer ยาวๆ
- ชื่อศิลปิน/โลโก้/โปสเตอร์ของจริง (ใช้ของสมมติ)
- หน้าหรือ route ใหม่นอกจากตาราง ถ้าต้องการให้ถามก่อน

## 3. Design tokens: ใช้เท่านั้น ห้าม hardcode

Token อยู่ใน `apps/web/src/app/globals.css` (`@theme`) ค่าตรงกับ `docs/design/design-prompts.md` §1

- สี: `bg`, `surface`, `surface-2`, `border`, `text`, `text-muted`, `primary` (#E11D63), `primary-fg`, `success`, `warning`, `danger`, `zone-vip`, `zone-gold`, `zone-silver`, `seat-booked`
- ✅ `className="bg-surface text-text border-border"`
- ❌ `className="bg-[#151520]"`, `style={{ color: '#fff' }}`, สี Tailwind default (`bg-pink-500`, `text-gray-400`)
- สีของโซนมาจาก `zone.color` ใน API เท่านั้น (ใช้ผ่าน CSS variable หรือ inline `style` เฉพาะกรณีนี้)
- Radius: `rounded-[--radius-control]` 12 / `rounded-[--radius-card]` 16 / ที่นั่ง 6 · Spacing ใช้ scale ของ Tailwind (4px grid)
- Font: IBM Plex Sans Thai (โหลดผ่าน `next/font/google`) · ราคาและเวลาใช้ `tabular-nums`
- ห้ามใช้ drop shadow; glow ใช้ได้เฉพาะ CTA หลัก

## 4. Components

ใช้ของที่มีก่อน ถ้าไม่มีให้สร้างใน `apps/web/src/components/` (1 component ต่อ 1 ไฟล์, PascalCase)

| Component | ใช้ที่ | หมายเหตุ |
|---|---|---|
| `EventCard` | 1 | default / sold out / skeleton |
| `ZoneMap` | 2 | stage บนสุด; โซนเต็ม = disabled |
| `QtyPicker` | 2 | 1..min(6, ที่ว่าง) |
| `SeatMap`, `SeatButton` | 3 | 4 สถานะ แยกกันด้วย**รูปร่าง** (✓, ลายทแยง, ✕) ไม่ใช่สีอย่างเดียว |
| `StickyBar` | 2, 3, 4, 4b | CTA หลัก 1 ปุ่มต่อหน้า |
| `Countdown` | 4, 4b | ใช้ `serverNow` ชดเชยนาฬิกาเครื่อง; < 60 วิ = warning; 0 = expired |
| `Toast` | 3, 4, 4b | info / danger / success |
| `PaymentMethodPicker` | 4b | PromptPay / บัตร / Mobile banking (ทั้งหมดจำลอง) |
| `MockBanner` | 4b, 5 | "โหมดจำลอง · ไม่มีการตัดเงินจริง" ห้ามเอาออก |
| `TicketQr` | 5 | QR บนพื้นขาวเสมอ |

**Library ที่ใช้ได้:** Next.js, Tailwind, `qrcode`, `clsx` · **ห้ามเพิ่ม** UI kit (MUI, Chakra, Ant), animation lib, icon pack ใหญ่ โดยไม่ถามก่อน (ไอคอนใช้ inline SVG หรือ `lucide-react` ตัวเดียว)

## 5. Copy (ข้อความ)

- ภาษาไทยทั้งหมด; ชื่อโซน VIP/GOLD/SILVER และตัวเลขเป็นอักษรละติน
- ราคา: `formatSatang()` จาก `@omega/shared` ให้ผลเป็น `฿6,500` ห้าม format เอง
- วันที่: `formatEventDate()` (Asia/Bangkok) ให้ผลเป็น `ส. 20 ธ.ค. 2026 · 19:00`
- ข้อมูลส่วนตัวบนหน้า 4b/5 ต้อง mask: `so***@example.com`, `08*****678`
- ข้อความมาตรฐาน (ห้ามเปลี่ยนคำ):
  - ที่นั่งถูกแย่ง: `ที่นั่ง {seat} เพิ่งถูกจอง`
  - หมดเวลา: `หมดเวลาจองที่นั่ง`
  - โหมดจำลอง: `โหมดจำลอง · ไม่มีการตัดเงินจริง`
  - ปุ่มจ่าย: `ชำระเงิน {total} (จำลอง)`
  - สำเร็จ: `จองสำเร็จ!`

## 6. Layout + responsive

- ออกแบบที่ **375px ก่อน** แล้วตรวจที่ 768 และ 1280 (เนื้อหา max-width 1120 จัดกึ่งกลาง)
- Padding ข้างจอ 16px · ปุ่ม ≥ 48px · touch target ≥ 44px (ที่นั่ง 32px แต่เลื่อน/ซูมได้)
- Sticky bar เผื่อ `env(safe-area-inset-bottom)`
- ผังที่นั่งกว้างกว่าจอได้: scroll แนวนอนภายในกล่อง ห้ามทำให้ทั้งหน้า scroll แนวนอน

## 7. ทุกหน้าต้องมี state ครบ

| State | ต้องมี |
|---|---|
| Loading | skeleton (ไม่ใช่ spinner เต็มจอ) |
| Empty | ข้อความ + ทางไปต่อ |
| Error | ข้อความภาษาคน + ปุ่มลองใหม่ (ห้ามโชว์ error code ดิบ) |
| 409 ที่นั่งถูกแย่ง | toast + refresh ผัง + เอาที่นั่งนั้นออกจากที่เลือก |
| 410 หมดเวลา | sheet "หมดเวลาจองที่นั่ง" + ปุ่มกลับไปเลือกใหม่ |
| Pending | ปุ่ม disabled + ข้อความกำลังทำ, กันกดซ้ำ |

## 8. Accessibility (บังคับ)

- Contrast ≥ 4.5:1 สำหรับตัวอักษร (สีใน token ผ่านแล้ว ห้ามทำชมพูให้สว่างขึ้นถ้าบนนั้นมีตัวอักษรขาว)
- ทุกที่นั่งมี `aria-label` เช่น `แถว A ที่นั่ง 5 ว่าง ราคา 6,500 บาท`; ที่นั่งเป็น `<button>`
- Focus ring 2px `primary` + offset 2px; ใช้คีย์บอร์ดได้ครบ flow
- Countdown มี `aria-live="polite"` (ประกาศทุกนาที ไม่ใช่ทุกวินาที)
- เคารพ `prefers-reduced-motion`

## 9. วิธีทำงานของ AI ในโปรเจกต์นี้

1. อ่าน DESIGN.md + task ที่เกี่ยวข้องในแผนก่อนเริ่ม
2. ทำทีละหน้าหรือทีละ component ไม่แก้ไฟล์นอกเหนือจาก task
3. เขียน test ก่อน (Vitest + Testing Library) ตามที่แผนระบุ
4. ใช้ type จาก `@omega/shared` ห้ามสร้าง type ซ้ำในฝั่ง web
5. ไม่เพิ่ม dependency, route หรือ feature นอก scope โดยไม่ถาม
6. เมื่อเสร็จ ให้รายงานว่าตรวจที่ 375px แล้ว, ผ่าน checklist §10 แล้ว และ test ผ่าน

## 10. Definition of Done (UI)

- [ ] ใช้ token อย่างเดียว ไม่มีสี hex ใน component (`grep -rn "#[0-9A-Fa-f]\{6\}" apps/web/src/components` ต้องว่าง)
- [ ] ดูที่ 375 / 768 / 1280 แล้วไม่มี overflow แนวนอน
- [ ] State ใน §7 ครบตามที่หน้านั้นใช้
- [ ] สถานะที่นั่งดูเป็นภาพขาวดำแล้วยังแยกออก
- [ ] ข้อความตรงตาม §5
- [ ] `pnpm lint && pnpm typecheck && pnpm --filter @omega/web test` ผ่าน
