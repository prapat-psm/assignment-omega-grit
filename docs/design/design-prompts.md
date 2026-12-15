# Design system + prompts สำหรับสร้าง UI

ไฟล์นี้ใช้ copy ไปวางใน AI design tool (Claude, v0, Figma Make, Lovable) ได้ทันที
ให้วาง **Prompt 0 (Master)** ก่อนทุกครั้ง แล้วตามด้วย prompt ของแต่ละหน้า
Token ทั้งหมดใน §1 นำไปใช้ใน `apps/web/src/app/globals.css` ได้ตรงๆ (Tailwind v4 `@theme`)

---

## 1. Design system (ข้อเสนอ แก้ได้)

### Mood
**"Night stage"** คือพื้นหลังเข้มเหมือนอยู่ในฮอลล์คอนเสิร์ต และใช้สีชมพูเป็นสีหลักเหมือนไฟเวที
ที่เลือก dark-first เพราะ poster และผังที่นั่งจะเด่นขึ้นบนพื้นเข้ม คนมักเปิดตอนกลางคืนช่วงกดบัตร และจะดูต่างจาก TTM/Eventpop ที่เป็นธีมสว่าง

### Color tokens

| Token | Hex | ใช้กับ |
|---|---|---|
| `bg` | `#0B0B12` | พื้นหลังแอป |
| `surface` | `#151520` | การ์ด, sheet |
| `surface-2` | `#1E1E2C` | input, ปุ่มรอง, แถวที่นั่ง |
| `border` | `#2A2A3A` | เส้นขอบ |
| `text` | `#F4F4F7` | ตัวอักษรหลัก |
| `text-muted` | `#A1A1B5` | ตัวอักษรรอง |
| `primary` | `#E11D63` | CTA, ที่นั่งที่เลือก, ลิงก์ |
| `primary-fg` | `#FFFFFF` | ตัวอักษรบน primary |
| `success` | `#22C55E` | จองสำเร็จ |
| `warning` | `#F59E0B` | countdown < 60 วิ |
| `danger` | `#EF4444` | error, หมดเวลา |
| `zone-vip` | `#C084FC` | โซน VIP |
| `zone-gold` | `#FBBF24` | โซน GOLD |
| `zone-silver` | `#94A3B8` | โซน SILVER |

**สถานะที่นั่ง** (ต้องแยกออกด้วย**รูปร่าง**ด้วย ไม่ใช่สีอย่างเดียว เพื่อคนตาบอดสี)

| สถานะ | ลักษณะ |
|---|---|
| ว่าง (available) | กรอบสีโซน 1.5px, พื้นโปร่ง, ตัวเลขที่นั่ง |
| ที่เลือก (selected) | พื้น `primary`, ไอคอน ✓ สีขาว |
| กำลังถูกจอง (held) | พื้น `surface-2` ลายเส้นทแยง, ตัวเลขจาง |
| จองแล้ว (booked) | พื้น `#3A3A4A`, ไอคอน ✕, กดไม่ได้ |

### Typography
- Font: **IBM Plex Sans Thai** (ไทย + อังกฤษในตัวเดียว, Google Fonts) ใช้ fallback เป็น `system-ui`
- ตัวเลขราคา/countdown ใช้ `font-variant-numeric: tabular-nums`
- Scale (mobile): display 28/34 bold · h1 22/28 semibold · h2 18/24 semibold · body 16/24 · small 14/20 · caption 12/16

### Spacing, radius, elevation
- Spacing ฐาน 4px (4, 8, 12, 16, 24, 32, 48)
- Radius: ปุ่ม/input 12px · การ์ด 16px · bottom sheet 24px ด้านบน · ที่นั่ง 6px
- Shadow: ไม่ใช้เงาบนพื้นเข้ม ใช้ `border` + glow ของ primary (`0 0 24px #E11D6355`) เฉพาะ CTA หลัก

### Layout
- Mobile-first ออกแบบที่ 375×812 ก่อน แล้วค่อยขยายไป tablet 768 และ desktop 1280 (max-width 1440 จัดกึ่งกลาง)
- Padding ข้างจอ 16px; ปุ่มสูงอย่างน้อย 48px; touch target ขั้นต่ำ 44px (ยกเว้นปุ่มที่นั่งที่ใช้ 32px แต่ซูมได้)
- Sticky bottom bar สูง 72px + safe-area-inset-bottom

### Motion
- 150–200ms ease-out สำหรับ hover/press; ที่นั่งเปลี่ยนสถานะแบบ realtime ให้ pulse 1 ครั้ง (400ms)
- เคารพ `prefers-reduced-motion`

### Accessibility
- Contrast ตัวอักษร ≥ 4.5:1 (คำนวณแล้ว: `text` บน `bg` 17.9:1, `text-muted` บน `bg` 7.7:1, ขาวบน `primary` 4.6:1, `primary` บน `bg` 4.3:1 ซึ่งผ่านเกณฑ์ 3:1 ของ UI component) ห้ามใช้ชมพูที่สว่างกว่านี้กับตัวอักษรสีขาว
- ที่นั่งทุกตัวมี `aria-label` เช่น "แถว A ที่นั่ง 5 ว่าง ราคา 6,500 บาท"
- Focus ring 2px `primary` + offset 2px

### Tailwind v4 tokens

```css
@import "tailwindcss";

@theme {
  --color-bg: #0B0B12;
  --color-surface: #151520;
  --color-surface-2: #1E1E2C;
  --color-border: #2A2A3A;
  --color-text: #F4F4F7;
  --color-text-muted: #A1A1B5;
  --color-primary: #E11D63;
  --color-primary-fg: #FFFFFF;
  --color-success: #22C55E;
  --color-warning: #F59E0B;
  --color-danger: #EF4444;
  --color-zone-vip: #C084FC;
  --color-zone-gold: #FBBF24;
  --color-zone-silver: #94A3B8;
  --color-seat-booked: #3A3A4A;
  --font-sans: "IBM Plex Sans Thai", system-ui, sans-serif;
  --radius-seat: 6px;
  --radius-control: 12px;
  --radius-card: 16px;
}
```

> หมายเหตุ: สีของโซนใน seed (`zones.color`) ควรตรงกับ `zone-vip/gold/silver`

---

## 2. Prompts

### Prompt 0: Master (วางก่อนทุก prompt)

```
You are designing a mobile-first web app called "Omega Live" — a concert ticket booking app for Thai users.
UI language: Thai (keep brand names, zone names VIP/GOLD/SILVER and prices in Latin digits).
Frame: iPhone 375×812 first; also show a 1280px desktop variant when asked.

Design system (use exactly):
- Mood "Night stage": dark UI like a concert hall, hot-pink stage-light accent.
- Colors: bg #0B0B12, surface #151520, surface-2 #1E1E2C, border #2A2A3A, text #F4F4F7, text-muted #A1A1B5,
  primary #E11D63 (white text on it), success #22C55E, warning #F59E0B, danger #EF4444.
  Zone colors: VIP #C084FC, GOLD #FBBF24, SILVER #94A3B8.
- Seat states must differ by shape, not only color:
  available = 1.5px outline in zone color + seat number; selected = filled #E11D63 + white check;
  held = surface-2 with diagonal stripes, faded number; booked = #3A3A4A + ✕ icon, not clickable.
- Font: IBM Plex Sans Thai. Sizes: display 28 bold, h1 22 semibold, h2 18 semibold, body 16, small 14, caption 12.
  Prices and timers use tabular numbers. Price format "฿6,500".
- 4px spacing grid, 16px screen padding. Radius: controls 12, cards 16, sheets 24, seats 6.
- No drop shadows; use borders. Only the main CTA gets a soft pink glow.
- Buttons ≥48px tall; touch targets ≥44px. Sticky bottom bar 72px + safe area.
- Accessibility: WCAG AA contrast, visible 2px pink focus ring, every seat has a readable label.
- Fictional content only: no real artists, venues may be real Bangkok venues.

Product flow (6 screens): Event list → Event detail (zone map + ticket quantity) → Seat map → Checkout (10-minute hold countdown + contact form) → Mock payment (final seat confirmation) → Booking success (e-ticket with QR).
No login. Payment is a clearly labeled SIMULATION: never look like it charges real money. Keep it clean, high-contrast and fast to scan; avoid clutter and stock-photo backgrounds behind text.
```

### Prompt 1: Event list (`/`)

```
Screen 1 — Event list.
- Top app bar: logo wordmark "Omega Live" left, no other icons.
- Heading "คอนเสิร์ตที่เปิดขาย" + small muted line "เลือกงานเพื่อจองที่นั่ง".
- Vertical list of event cards (3 items). Each card: 16:9 poster image with rounded top corners,
  then title (h2), artist (small muted), a row with calendar icon + "ส. 20 ธ.ค. 2026 · 19:00",
  a row with pin icon + venue, and bottom row "เริ่มต้น ฿2,500" left and a pill "ซื้อบัตร" (primary) right.
- One card shows a "ขายหมดแล้ว" muted badge and disabled button.
- States to show: loading skeleton (3 card skeletons), empty state ("ยังไม่มีงานที่เปิดขาย").
- Desktop 1280: 3-column grid.
Sample events: "Neon Pulse Live 2026" by "The Midnight Echo", Impact Arena; "Siam Soundwave" by "Luna Ray", Thunder Dome;
"Riverside Acoustic Night" by "Paper Lanterns", Union Hall.
```

### Prompt 2: Event detail + zone map + quantity (`/events/[slug]`)

```
Screen 2 — Event detail with zone selection.
- Hero: poster full width with dark gradient at the bottom, back arrow top-left, title + artist over the gradient.
- Info row chips: date/time, venue.
- Section "เลือกโซน": a simplified stage map. A wide rounded "STAGE" bar at top (bright white top edge, white bold text),
  below it zone blocks arranged like a theatre: VIP (front, center, purple), GOLD (middle, wider, yellow),
  SILVER (back, widest, gray). Each block shows zone name, "฿6,500" and "ว่าง 28 ที่".
  Selected zone has a 2px white outline and a check badge; a sold-out zone is desaturated with "เต็ม".
- Below the map, a list version of the same zones (for accessibility), each row tappable.
- Section "จำนวนบัตร": stepper [–] 2 [+], helper text "สูงสุด 6 ใบต่อการจอง".
- Sticky bottom bar: left "GOLD · 2 ใบ" and "฿9,000", right primary button "เลือกที่นั่ง".
  Disabled until a zone is chosen.
- Show the state before a zone is selected and after.
```

### Prompt 3: Seat map (`/events/[slug]/zones/[zoneId]`)

```
Screen 3 — Seat map for one zone (most important screen; make it excellent on 375px).
- Top bar: back arrow, title "GOLD · ฿4,500", subtitle "เลือก 2 ที่นั่ง".
- Bold "STAGE" bar at top of the map area: bright white top edge like stage lights fading into the bar, white bold text.
- Seat grid: rows E–J, 12 seats per row, row letter at the left of each row, small aisle gap after seat 6.
  Seats are 32px rounded squares with 6px gap; map scrolls horizontally if wider than the screen, with pinch-zoom hint
  "ใช้สองนิ้วเพื่อซูม".
- Mix of states visible: most available, ~15% booked, 2 held (striped), 2 selected (pink with check).
- Legend row under the map: ว่าง / ที่เลือก / กำลังถูกจอง / จองแล้ว with the exact seat visuals.
- Live indicator pill near the title: green dot + "อัปเดตสด".
- Toast example at top: "ที่นั่ง F7 เพิ่งถูกจอง" (danger tint) — appears when a selected seat gets taken by someone else.
- Sticky bottom bar: "เลือกแล้ว 2/2 · E5, E6" and total "฿9,000", primary button "ยืนยันที่นั่ง".
  Show disabled variant "เลือกแล้ว 1/2".
- Show the "seat taken" error state and the loading state of the confirm button (spinner + "กำลังล็อกที่นั่ง…").
```

### Prompt 4: Checkout with countdown (`/checkout/[holdId]`)

```
Screen 4 — Checkout.
- Prominent countdown card at top: clock icon + "ล็อกที่นั่งไว้ให้คุณ" + big timer "09:42" (tabular, 32px).
  Thin progress bar draining left to right. Under 60 seconds the card turns warning amber; at 0 it turns danger red.
- Order summary card: event title, date, zone chip (GOLD color), seats "E5, E6", line items "฿4,500 × 2", total bold "฿9,000".
- Form "ข้อมูลผู้จอง": ชื่อ-นามสกุล, อีเมล, เบอร์โทรศัพท์ (numeric keypad, placeholder "0812345678").
  Labels above inputs, helper/error text below. Show an error example: "เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก".
- Small link "← เปลี่ยนที่นั่ง" (releases the hold).
- Sticky bottom bar: total + primary button "ถัดไป: ชำระเงิน" (with glow).
- Expired state: full-width modal/sheet "หมดเวลาจองที่นั่ง" with explanation and button "เลือกที่นั่งใหม่".
```

### Prompt 4b: Mock payment = ยืนยันที่นั่ง (`/checkout/[holdId]/payment`)

```
Screen 4b — Mock payment (final seat confirmation). This is a SIMULATION for a demo.
- Top: a full-width info banner in amber tint: "โหมดจำลอง · ไม่มีการตัดเงินจริง".
- Compact countdown pill in the top bar "⏱ 07:15" (same states as Screen 4: amber < 60s, red at 0).
- Summary card: event, date, zone chip + seats "E5, E6", contact recap "สมชาย ใจดี · so***@example.com · 08*****678" with "แก้ไข" link.
- Section "เลือกวิธีชำระเงิน": three large radio cards, one selected at a time, selected = 2px primary border + check:
  1) PromptPay — logo-like icon, shows a sample QR inside the card when selected with caption "QR ตัวอย่าง (จำลอง)".
  2) บัตรเครดิต/เดบิต — when selected shows disabled fields prefilled "4242 4242 4242 4242", "12/28", "•••".
  3) Mobile Banking — when selected shows a row of 4 generic bank circles (no real bank logos).
- Price breakdown: "฿4,500 × 2", "ค่าธรรมเนียม ฿0", total bold "฿9,000".
- Sticky bottom bar: primary button "ชำระเงิน ฿9,000 (จำลอง)", disabled until a method is selected.
- Processing state: overlay with spinner and "กำลังชำระเงิน…" (1.5 s), then go to success.
- Expired state: same "หมดเวลาจองที่นั่ง" sheet as Screen 4.
Do not use real payment brand logos (Visa, Mastercard, bank logos); use neutral icons.
```

### Prompt 5: Booking success / e-ticket (`/bookings/[code]`)

```
Screen 5 — Booking success and e-ticket.
- Success header: animated check in a green circle, "จองสำเร็จ!" (display), muted "เราได้ส่งรายละเอียดไปที่ so***@example.com".
- Ticket card styled like a physical ticket: top part with event title, artist, date, venue;
  a perforated divider (dashed line with half-circle notches on both sides);
  bottom part with a large white QR code (on white rounded square for scannability),
  booking code "OMG-7K2Q9X" in large monospace with a copy icon,
  zone chip + seats "E5, E6", name, masked phone "08*****678", total "฿9,000", "ชำระผ่าน PromptPay (จำลอง)".
- Buttons: secondary "บันทึกรูปบัตร", primary "กลับหน้าแรก".
- Note text: "แสดง QR นี้พร้อมบัตรประชาชนที่หน้างาน".
```

### Prompt 6: Component sheet (optional)

```
Create a component sheet on one canvas using the same design system:
Buttons (primary / secondary / ghost / disabled / loading), Inputs (default / focus / error / disabled),
Seat (available per zone color / selected / held / booked, plus focus state), Zone chip (VIP / GOLD / SILVER),
Quantity stepper, Countdown card (normal / warning / expired), Toast (info / danger / success),
Event card (default / sold out / skeleton), Sticky bottom bar (enabled / disabled), Live indicator pill,
Payment method radio card (default / selected, for PromptPay / card / mobile banking), Mock mode banner.
Label each variant.
```

---

## 3. Checklist ตอนรีวิวดีไซน์
- [ ] ดูที่ 375px แล้วอ่านง่าย ไม่ต้องซูมยกเว้นผังที่นั่ง
- [ ] สถานะที่นั่ง 4 แบบแยกกันออกแม้ดูเป็นภาพขาวดำ
- [ ] ราคาทุกที่ใช้รูปแบบ `฿6,500`
- [ ] ทุกหน้ามี loading / error / empty state
- [ ] ปุ่ม CTA หลักมีแค่ 1 ปุ่มต่อหน้า
