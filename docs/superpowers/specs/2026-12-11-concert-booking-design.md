# Concert Ticket Booking — Design

วันที่: 2026-12-11 · Demo: อังคาร 15 ธ.ค. 2026, 19:00 (Asia/Bangkok)

## 1. Intent (ทำไม)

Assignment สัมภาษณ์งาน (omega grit) จำลองระบบจองตั๋ว Event/Concert บนเว็บ
เป้าคือ **ผ่านโจทย์ครบ + โดดเด่นตอน Q&A** โดยโชว์ว่าเข้าใจปัญหาจริงของระบบขายตั๋ว
(จองซ้ำ, คนเข้าพร้อมกันเยอะ) ไม่ใช่แค่ CRUD

## 2. Requirements

### จากโจทย์ (ต้องมี)
| # | Requirement |
|---|---|
| R1 | Responsive บน mobile |
| R2 | User flow: เลือก Event ➝ เลือกประเภท (zone) ➝ เลือกที่นั่งตามแผนผัง + จำนวนตั๋ว ➝ จองสำเร็จ |
| R3 | เก็บข้อมูลการจองลง PostgreSQL |
| R4 | Backend: TypeScript + PostgreSQL · Frontend: Next.js |
| R5 | README: วิธี run backend + frontend พร้อมอธิบายการทำงาน |
| R6 | Live demo + Q&A |

### ที่เราเพิ่ม (Level 2 — ตกลงกันแล้ว)
| # | Requirement |
|---|---|
| X1 | **ห้ามจองที่นั่งซ้ำ** การันตีที่ระดับ DB + มี concurrency test เป็นหลักฐาน |
| X2 | **Seat hold 10 นาที** + countdown บนจอ หมดเวลาปล่อยที่นั่งคืน |
| X3 | **Realtime seat status** (Postgres LISTEN/NOTIFY ➝ SSE) — demo มือถือ 2 เครื่อง |
| X4 | **E-ticket QR code** หน้า booking สำเร็จ |
| X5 | **CI** GitHub Actions: Vitest + Playwright e2e (viewport iPhone) |
| X6 | **Demo reset** endpoint (ล้าง + seed ใหม่) |
| X7 | **Deploy จริง** บน Railway — กรรมการเปิดบนมือถือตัวเองได้ |
| X8 | README มีหัวข้อ **"Scaling to 100k users"** (อธิบาย ไม่ต้องสร้าง) |

## 3. Goals / Non-goals / Anti-goals

- **Goals:** flow ครบลื่นบนมือถือ, ไม่มีจองซ้ำแม้ยิงพร้อมกัน, deploy ใช้ได้จริง, README อธิบายชัด
- **Non-goals:** login/สมัครสมาชิก, payment จริง (มีแค่หน้าจ่ายเงิน**จำลอง** ดู §12.2), admin CMS, multi-language, Redis, waiting room จริง, microservices
- **Anti-goals (ถือว่าล้มเหลวแม้ทำงานได้):**
  - demo พังกลางคันเพราะของเสริม ➝ ของเสริมทุกตัวต้องปิด/ถอยได้ (เช่น SSE ล้ม ➝ fallback polling)
  - over-engineer จน flow หลักไม่เสร็จ ➝ flow หลักต้องเสร็จก่อนของเสริมเสมอ
  - Desktop สวยแต่ mobile ใช้ยาก ➝ ออกแบบ mobile-first

## 4. Market research — ระบบจริงในไทย

| | Thai Ticket Major | Eventpop | Ticketmelon | **ของเรา** |
|---|---|---|---|---|
| ส่วนแบ่ง/จุดเด่น | ~90% ของตั๋วการแสดงในไทย, 8M+ ใบ | event หลากหลาย, e-ticket ใน wallet | indie/เทศกาล, ให้ organizer ตั้งค่าเอง | demo |
| Waiting room | Queue-it (FIFO, เห็นลำดับ/เวลารอ) | มีสำหรับงานใหญ่ | organizer ตั้งเวลาเปิดคิว (เช่น 8:30 ขาย 10:00), เลขคิวล็อก ไม่ต้อง refresh | **อธิบายใน README** |
| เลือกโซน/ที่นั่ง | popup โซนซ้าย + ที่ว่างขวา | ดูผังที่นั่งหลังซื้อได้ | ขึ้นกับงาน | ผังโซน ➝ ผังที่นั่ง |
| เวลาจ่ายเงิน | checkout จำกัดเวลา | ต้องจองและจ่ายในเวลาที่กำหนด, จองก่อนจ่ายทีหลังไม่ได้ | — | **hold 10 นาที + countdown** |
| E-ticket | e-ticket/QR, รับหน้างาน, ส่งไปรษณีย์ | QR + ชื่อ, แสดงบนมือถือ + บัตรประชาชน | e-ticket | **QR บนหน้ายืนยัน** |
| บทเรียน | เคยล่มทุกครั้งที่ K-pop เปิดขายก่อนใช้ queue; กรณี Coldplay 2017 ขายที่นั่งที่ไม่มีจริง/ซ้ำ | — | — | **UNIQUE constraint กันซ้ำ** |

ข้อมูลเพิ่ม: KONticket (ไทย) รับ peak **380,000 concurrent users** ด้วย virtual waiting room และพบ **bot 32%** ของ traffic (ตัวเลขจาก vendor)

Sources: [Queue-it × ThaiTicketMajor](https://www.queue-it.com/success-stories/thaiticketmajor) ·
[Ticketmelon queue](https://organizer.ticketmelon.com/help-center/how-does-the-queueing-system-work) ·
[Eventpop buy ticket FAQ](https://eventpop-help-center-en.helpscoutdocs.com/article/692-question-about-buy-ticket) ·
[Eventpop e-ticket](https://eventpop-help-center-en.helpscoutdocs.com/article/728-how-to-use-e-ticket) ·
[TTM purchase flow](https://stylevanity.com/how-to-buy-k-pop-concert-tickets-on-thaiticketmajor/) ·
[Coldplay oversell](https://bk.asia-city.com/node/112745) ·
[KONticket 380k users](https://natlawreview.com/press-releases/thailands-konticket-delivers-fair-concert-ticketing-stclab-support-detecting)

**ข้อสรุปที่นำมาใช้:** hold มีเวลาจำกัด (ทุกเจ้าทำ), QR e-ticket (มาตรฐาน), DB ต้องกันซ้ำ (บทเรียน Coldplay), waiting room คือคำตอบเรื่อง scale (TTM, KONticket)

## 5. Approaches

| | A. Monorepo Web + API ✅ | B. Next.js ตัวเดียว | C. Go + Next.js |
|---|---|---|---|
| โครง | `apps/web` + `apps/api` + `packages/shared` | Route Handlers เป็น backend | Go (chi+sqlc) แยก |
| ข้อดี | backend/frontend แยกชัดตาม README โจทย์, share Zod types | เร็วสุด | ดูเก่ง |
| ข้อเสีย | config มากกว่า (แก้ด้วย rewrites + env validation + Railway project เดียว) | ตอบ "backend อยู่ไหน" ไม่ชัด | ต้องเรียนภาษาใหม่, ไม่ share types |

**เลือก A** — Prapat เลือก, ตรงโจทย์ที่สุดและอยู่ใน stack ที่ถนัด

## 6. Tech stack (ตกลงแล้ว)

| ส่วน | เลือก |
|---|---|
| Monorepo | pnpm workspaces (1 repo) |
| Frontend | Next.js App Router + TypeScript + Tailwind CSS |
| Backend | Hono (TypeScript, Node runtime) |
| DB | PostgreSQL 16 + Drizzle ORM + drizzle-kit migrations |
| Validation | Zod (shared ใน `packages/shared`) |
| Test | Vitest (web + api), Playwright (e2e mobile viewport) |
| Realtime | Postgres `LISTEN/NOTIFY` ➝ SSE |
| QR | `qrcode` (render ฝั่ง client หรือ server) |
| Local | Docker Compose |
| Deploy | Railway (web + api + Postgres ใน project เดียว) |
| CI | GitHub Actions |

## 7. Repo & containers

```
assignment-omega-grit/            (1 repo)
├─ apps/
│  ├─ web/        Next.js           → Dockerfile
│  └─ api/        Hono + Drizzle    → Dockerfile
├─ packages/
│  └─ shared/     Zod schemas + types (Event, Zone, Seat, Hold, Booking)
├─ docker-compose.yml
├─ .github/workflows/ci.yml
├─ .env.example
└─ README.md
```

**Docker Compose (local) — 3 containers**
| Service | Image | Port | หมายเหตุ |
|---|---|---|---|
| `postgres` | postgres:16-alpine | 5432 | volume `pgdata`, healthcheck |
| `api` | build `apps/api` | 4000 | start: migrate ➝ (seed ถ้า DB ว่าง) ➝ serve; depends_on postgres healthy |
| `web` | build `apps/web` | 3000 | env `API_URL=http://api:4000` |

## 8. Architecture

```
Browser (mobile)
   │  same-origin  /api/*
   ▼
Next.js (web) ── rewrites ──► Hono (api) ──► PostgreSQL
                                  ▲   LISTEN seat_changes │
                                  └──────── NOTIFY ◄──────┘
```

- Browser เรียกแค่ `/api/*` ของ web ➝ Next.js `rewrites()` ส่งต่อไป `API_URL` ➝ **ไม่มี CORS**
- Server Components ของ Next.js เรียก `API_URL` ตรง (server-to-server)
- `rewrites()` อ่าน `API_URL` ตอน **build** ➝ ต้องตั้งเป็น build-time env บน Railway ด้วย
- SSE: ถ้า rewrites buffer/timeout stream ➝ เปลี่ยนเป็น Route Handler `app/api/events/[slug]/stream/route.ts` ที่ proxy stream เอง
- Env validate ด้วย Zod ตอน start ทั้ง 2 app (ขาดตัวไหน crash พร้อมบอกชื่อ)

## 9. Data model

ราคาเก็บเป็น **satang (integer)** ไม่ใช้ float. เวลาเก็บ `timestamptz`, แสดงผล Asia/Bangkok

```
events        id uuid PK, slug unique, title, artist, venue, starts_at, poster_url, description
zones         id uuid PK, event_id FK, name, price_satang int, color, sort_order
              (zone = "ประเภทบัตร" ในโจทย์ เช่น VIP / GOLD / SILVER)
seats         id uuid PK, event_id FK, zone_id FK, row_label text, number int
              UNIQUE(zone_id, row_label, number)
seat_holds    seat_id PK FK→seats, hold_id uuid, event_id, expires_at timestamptz
              INDEX(hold_id), INDEX(expires_at)
bookings      id uuid PK, code text unique (เช่น "OMG-7K2Q9X"), event_id FK, hold_id uuid unique,
              customer_name, email, phone, total_satang int,
              payment_method text CHECK IN ('promptpay','card','mobile_banking'), created_at
booking_seats booking_id FK, seat_id FK **UNIQUE**, event_id
```

**จุดกันจองซ้ำ (X1):** `seat_holds.seat_id` เป็น PK ➝ hold ซ้ำไม่ได้ และ `booking_seats.seat_id` UNIQUE ➝ จองซ้ำไม่ได้
แม้โค้ดฝั่ง app มีบั๊ก DB ก็ยังกันให้ (defense in depth)

**สถานะที่นั่ง** (คำนวณ ไม่เก็บ): `booked` ถ้ามีใน booking_seats · `held` ถ้ามี hold ที่ยังไม่หมดอายุ · ไม่งั้น `available`

## 10. Booking logic

**สร้าง hold** — `POST /holds { eventId, zoneId, seatIds[] }` (1–6 ที่นั่ง, zone เดียวกัน)
ใน transaction เดียว:
1. `DELETE FROM seat_holds WHERE seat_id = ANY($seats) AND expires_at < now()` (เคลียร์ hold หมดอายุ)
2. ถ้ามีที่นั่งใดอยู่ใน `booking_seats` ➝ 409
3. `INSERT INTO seat_holds ... ON CONFLICT (seat_id) DO NOTHING RETURNING seat_id`
4. ถ้าได้คืนไม่ครบ ➝ ROLLBACK ➝ 409 `{ unavailableSeatIds }`
5. COMMIT ➝ `NOTIFY seat_changes` ➝ คืน `{ holdId, expiresAt }` (now + 10 นาที)

**ยืนยันการจอง** — `POST /bookings { holdId, customerName, email, phone, paymentMethod }` (idempotent ด้วย `hold_id`)
ใน transaction:
0. ถ้ามี booking ที่ `hold_id` นี้อยู่แล้ว ➝ คืน booking เดิม (200) — กันกดซ้ำ/retry
1. lock holds ของ `hold_id` (`SELECT ... FOR UPDATE`) ต้องครบและ `expires_at > now()` ไม่งั้น 410 Gone
2. INSERT bookings + booking_seats (UNIQUE กันซ้ำอีกชั้น ถ้าชน ➝ 409)
3. DELETE holds ของ hold_id ➝ COMMIT ➝ NOTIFY ➝ คืน `{ code }`
- `bookings.hold_id` unique ➝ ต่อให้ 2 request ชนกัน ก็สร้าง booking ได้แค่ 1
- ตอนสร้าง hold (ขั้น 2) เช็ก booking_seats ด้วย `FOR UPDATE`/ใน transaction เดียวกัน; ช่องว่าง race เล็กๆ ยังถูกปิดด้วย UNIQUE ของ booking_seats

**ปล่อย hold:** `DELETE /holds/:holdId` (กดย้อนกลับ) · หมดอายุ ➝ ถือว่าว่างทันทีด้วย `expires_at` (ไม่ต้องมี cron) + api มี interval ทุก 30 วิ ลบ hold หมดอายุแล้ว NOTIFY เพื่อให้ realtime อัปเดต

## 11. API (Hono)

| Method | Path | หน้าที่ |
|---|---|---|
| GET | `/health` | healthcheck (Railway) |
| GET | `/events` | รายการ event |
| GET | `/events/:slug` | รายละเอียด + zones + จำนวนที่ว่างต่อ zone |
| GET | `/events/:slug/zones/:zoneId/seats` | ที่นั่งทั้งหมด + status |
| GET | `/events/:slug/stream` | SSE: `{ seatIds, status }` เมื่อมีการเปลี่ยน |
| POST | `/holds` | สร้าง hold |
| GET | `/holds/:holdId` | รายละเอียด hold (หน้า checkout + countdown) |
| DELETE | `/holds/:holdId` | ปล่อย hold |
| POST | `/bookings` | ยืนยันการจอง |
| GET | `/bookings/:code` | หน้ายืนยัน/e-ticket (mask อีเมล/เบอร์ เช่น `so***@example.com`) |
| POST | `/admin/reset` | ล้าง + seed (ต้องมี header `x-admin-token`) |

Request/response schema อยู่ใน `packages/shared` ใช้ทั้ง validate ฝั่ง api และ type ฝั่ง web
Error format เดียว: `{ error: { code, message, details? } }`

## 12. Frontend (mobile-first)

| Route | หน้าจอ |
|---|---|
| `/` | การ์ด event (poster, ชื่อ, วันที่, ราคาเริ่มต้น) |
| `/events/[slug]` | รายละเอียด + **ผังโซน** (stage ด้านบน, กล่องโซนสีตามราคา, แสดงที่ว่าง) + เลือกจำนวน 1–6 |
| `/events/[slug]/zones/[zoneId]?qty=N` | **ผังที่นั่ง** grid: ว่าง/ถูกจอง/ถูก hold/ที่เลือก · เลือกได้ครบ N · sticky bottom bar "ยืนยัน N ที่นั่ง ฿xxx" ➝ สร้าง hold |
| `/checkout/[holdId]` | countdown 10:00 + สรุปที่นั่ง/ราคา + ฟอร์ม ชื่อ/อีเมล/เบอร์ ➝ "ถัดไป: ชำระเงิน" |
| `/checkout/[holdId]/payment` | **หน้าจ่ายเงินจำลอง** (ยืนยันที่นั่งขั้นสุดท้าย): สรุปทั้งหมด + เลือกวิธีจ่าย ➝ "ชำระเงิน (จำลอง)" ➝ จอง |
| `/bookings/[code]` | ✅ สำเร็จ + QR + รายละเอียด (e-ticket) |

```
┌──────────────────────┐   ┌──────────────────────┐
│ ←  VIP · ฿6,500      │   │ ⏱ เหลือเวลา 09:42     │
│      [ STAGE ]       │   │ VIP  A5, A6          │
│ A ○○●●○○◉◉○○         │   │ รวม ฿13,000          │
│ B ○○○●○○○○○○         │   │ ชื่อ  [__________]   │
│ C ○○○○○○◐◐○○         │   │ อีเมล [__________]   │
│ ○ว่าง ●จองแล้ว ◉เลือก │   │ เบอร์ [__________]   │
├──────────────────────┤   ├──────────────────────┤
│ เลือก 2/2  [ถัดไป ➝] │   │    [ ยืนยันการจอง ]  │
└──────────────────────┘   └──────────────────────┘
```

- ผังที่นั่ง: CSS grid ปุ่มขนาดแตะได้ (≥ 32px), zoom/scroll แนวนอนเมื่อ zone กว้าง, มี `aria-label` ต่อที่นั่ง
- Realtime: `EventSource('/api/events/:slug/stream')` อัปเดตสถานะ; ถ้าที่นั่งที่เลือกไว้ถูกคนอื่นจอง ➝ เอาออก + toast
- **Fallback:** ถ้า SSE error ➝ polling ทุก 5 วิ
- 409 ตอนสร้าง hold ➝ toast "ที่นั่ง A5 เพิ่งถูกจอง" + refresh ผัง · 410 ตอนจอง ➝ "หมดเวลา" ➝ กลับไปเลือกใหม่

## 12.1 Scope ของ "ประเภท"

โจทย์: "เลือกประเภท, เลือกที่นั่งตามแผนผัง และจำนวนตั๋ว" ➝ **ทุกโซนเป็นที่นั่งมีเลข** (ประเภท = zone/ราคา)
โซนยืน (standing/GA) **ไม่ทำ** — ถ้าถูกถามตอบได้ว่าใช้ capacity counter + row lock แทน UNIQUE ต่อที่นั่ง

## 12.2 หน้าจ่ายเงินจำลอง (mock payment = ยืนยันที่นั่ง)

- ไม่มีการเชื่อม payment gateway จริงและไม่ได้เก็บข้อมูลบัตร มีแถบบอกชัดว่า "โหมดจำลอง ไม่มีการตัดเงินจริง"
- ข้อมูลจากฟอร์ม checkout เก็บใน `sessionStorage` (key `checkout:{holdId}`) ถ้าเปิดหน้า payment ตรงๆ โดยไม่มีข้อมูล ให้กลับไปหน้า checkout
- วิธีจ่าย: PromptPay (แสดง QR ตัวอย่าง), บัตรเครดิต (ช่องกรอกแบบ disabled พร้อมเลขตัวอย่าง), Mobile banking (รายชื่อธนาคาร)
- กด "ชำระเงิน ฿x (จำลอง)" ➝ แสดง "กำลังชำระเงิน…" 1.5 วินาที ➝ `POST /bookings` พร้อม `paymentMethod` ➝ หน้าสำเร็จ
- countdown ของ hold ยังเดินต่อในหน้านี้ ถ้าหมดเวลาจะใช้ flow 410 เหมือนเดิม
- e-ticket แสดงวิธีจ่าย เช่น "ชำระผ่าน PromptPay (จำลอง)"
- เหตุผล: flow ดูเหมือนระบบจริง (ทุกเจ้าที่สำรวจมีขั้นตอนจ่ายภายในเวลาที่จำกัด) และเป็นจุดที่ตอบ Q&A ได้ว่าถ้าใช้จริงจะต่อ gateway (เช่น Omise/2C2P) ตรงไหน คือเปลี่ยน booking เป็นสถานะ `PENDING_PAYMENT` แล้วยืนยันจาก webhook

## 13. Seed data

3 events (ชื่อสมมติ ไม่ใช้ศิลปินจริง) แต่ละงาน 3–4 โซน เช่น VIP ฿6,500 (4×10), GOLD ฿4,500 (6×12), SILVER ฿2,500 (8×14)
มีบาง booking ล่วงหน้าเพื่อให้ผังดูสมจริง · seed เป็นสคริปต์เดียวใช้ทั้ง local, CI, และ `/admin/reset`

## 14. Testing

- **Unit (Vitest):** Zod schemas, คำนวณราคา, สร้าง booking code, seat status
- **Integration (Vitest + Postgres จริง):** api routes ทั้งหมดกับ DB test
  - **Concurrency test (หลักฐาน X1):** ยิง 200 `POST /holds` ที่นั่งเดียวกันพร้อมกัน ➝ สำเร็จ 1, ที่เหลือ 409
  - hold หมดอายุ ➝ จองไม่ได้ (410) และคนอื่น hold ต่อได้
  - double submit `POST /bookings` ➝ ได้ booking เดียว
- **Component (Vitest + Testing Library):** seat map เลือกเกิน N ไม่ได้, countdown
- **E2E (Playwright, iPhone viewport):** flow เต็ม event ➝ zone ➝ seats ➝ checkout ➝ payment (จำลอง) ➝ QR
- **CI:** GitHub Actions + postgres service container: lint, typecheck, vitest, playwright

## 15. Deploy (Railway)

1 Railway project, 3 services, deploy อัตโนมัติเมื่อ push `main`
| Service | Source | Env |
|---|---|---|
| Postgres | Railway Postgres | — |
| api | `apps/api/Dockerfile` | `DATABASE_URL` (private network), `ADMIN_TOKEN`, `PORT` |
| web | `apps/web/Dockerfile` | `API_URL` = private URL ของ api |

- api รัน migration ก่อน start · healthcheck `/health`
- web เป็น service เดียวที่มี public domain
- ตรวจหลัง deploy: เปิดบนมือถือจริง, จองครบ flow, ทดสอบ 2 เครื่องพร้อมกัน

## 16. Scaling to 100k (ใส่ใน README — ไม่สร้าง)

ระบบปัจจุบัน **ถูกต้อง** (ไม่มีจองซ้ำ) แต่ **ไม่รองรับ** 100k concurrent: คอขวดที่ DB connections (~100), hot rows, api instance เดียว
แนวทางระดับคอนฯ ใหญ่ เรียงตามผลลัพธ์:
1. **Virtual waiting room** (Queue-it / Cloudflare) ปล่อยคนเข้าทีละ N ต่อนาที — แบบที่ TTM/KONticket ใช้
2. **Seat hold ใน Redis** `SET seat:{id} {holdId} NX EX 600` — DB รับแค่ booking ที่ยืนยัน
3. **ผังที่นั่งจาก CDN**, สถานะว่างผ่าน Redis + SSE fan-out
4. **API stateless + autoscale**, PgBouncer
5. **Anti-bot:** rate limit, captcha, จำกัดต่อบัตรประชาชน
พร้อม diagram และตอบว่าแต่ละขั้นแก้คอขวดตัวไหน

## 17. Timeline

| วัน | งาน |
|---|---|
| ศ. 11 | design ➝ plan ➝ โครง monorepo + compose + CI เปล่า |
| ส. 12 | api: schema, seed, holds, bookings, concurrency test |
| อา. 13 | web: flow ครบ mobile-first |
| จ. 14 | SSE realtime, checkout + **payment จำลอง**, QR, reset, e2e ➝ **deploy Railway** |
| อ. 15 | **code freeze 12:00** ➝ ซ้อม demo + Q&A ➝ 19:00 demo |

ถ้าล่าช้า ตัดตามลำดับนี้: realtime SSE (เหลือ polling) ➝ e2e ➝ หน้า payment เหลือแค่ PromptPay ➝ QR. ห้ามตัด X1, X2, deploy

## 18. Decided vs left to builder

**ตกลงแล้ว (Prapat):** approach A, Railway ทั้งหมด, Level 2 + ของเสริม 1–5, ไม่มี login/payment จริง, มีหน้าจ่ายเงินจำลอง (เพิ่ม 12 ธ.ค.), demo 15 ธ.ค. 19:00
**Claude เป็นคนเลือก (แก้ได้):** Hono, Drizzle, Tailwind, hold 10 นาที, สูงสุด 6 ที่นั่ง/booking, 1 zone/booking, ราคาเป็น satang, SSE + polling fallback, ชื่อศิลปินสมมติ
**Claude เลือกหลัง review:** QR encode URL `/bookings/{code}`, lint ใช้ ESLint + Prettier (ตาม Next.js default), ไม่มีโซนยืน
**ปล่อยให้ builder:** UI library เสริม (เช่น shadcn/ui), รูปแบบ booking code, สี/ฟอนต์, โครงไฟล์ภายใน app, วิธี run Postgres ใน test (compose หรือ testcontainers)
