# Omega Concert: ระบบจองบัตรคอนเสิร์ต

## 1. ภาพรวม

เว็บจองบัตรคอนเสิร์ตแบบ mobile-first: เลือกงาน ➝ เลือกโซน (ประเภทบัตร) และจำนวน ➝ เลือกที่นั่งบนผัง ➝ กรอกข้อมูล ➝ จ่ายเงิน (จำลอง) ➝ ได้ e-ticket พร้อม QR

**Live demo:** https://omegaweb-production.up.railway.app · เปิดบนมือถือได้เลย ไม่ต้อง login

| 1. รายการงาน | 2. เลือกโซน | 3. เลือกที่นั่ง | 4. E-ticket |
|---|---|---|---|
| ![events](docs/screenshots/01-events.png) | ![zones](docs/screenshots/02-zones.png) | ![seat map](docs/screenshots/03-seat-map.png) | ![e-ticket](docs/screenshots/04-e-ticket.png) |

สิ่งที่ทำเพิ่มจากโจทย์

- **ไม่มีการจองซ้ำ** แม้ยิงพร้อมกัน 200 request (มี concurrency test เป็นหลักฐาน)
- **Hold ที่นั่ง 10 นาที** พร้อม countdown ถ้าหมดเวลา ที่นั่งจะว่างเอง
- **Realtime:** ที่นั่งที่คนอื่นกำลังจองจะเปลี่ยนสีบนเครื่องเราทันที (SSE) ถ้า SSE ใช้ไม่ได้จะเปลี่ยนเป็น polling ทุก 5 วิ
- **หน้าจ่ายเงินจำลอง** (ไม่มีการตัดเงินจริง) และ **e-ticket QR**
- CI: lint, typecheck, unit/integration test, e2e บน iPhone viewport

## 2. Tech stack และเหตุผล

| ส่วน | เลือก | เหตุผล |
|---|---|---|
| Monorepo | pnpm workspaces | web กับ api ใช้ type และ Zod schema ชุดเดียวกันจาก `packages/shared` แก้ที่เดียว type เช็กทั้งสองฝั่ง |
| Frontend | Next.js (App Router) + TypeScript + Tailwind CSS | Server Components ดึงข้อมูลฝั่ง server หน้าแรกโหลดเร็วบนมือถือ |
| Backend | Hono (TypeScript, Node) | เล็ก เร็ว test ง่ายด้วย `app.request()` โดยไม่ต้องเปิด port |
| Database | PostgreSQL 16 + Drizzle ORM | ใช้ constraint ของ DB (PK, UNIQUE) กันจองซ้ำ และ `LISTEN/NOTIFY` ทำ realtime ได้โดยไม่ต้องมี Redis |
| Validation | Zod | validate request ฝั่ง api และเป็น type ฝั่ง web ในตัวเดียว |
| Realtime | Postgres `LISTEN/NOTIFY` ➝ Server-Sent Events | ส่งทางเดียว (server ➝ browser) พอ ง่ายกว่า WebSocket และผ่าน proxy ได้ |
| Test | Vitest, Testing Library, Playwright | test ทุกชั้นด้วยภาษาเดียว |
| Local | Docker Compose | รันทั้งระบบด้วยคำสั่งเดียว |
| Deploy | Railway | web + api + Postgres อยู่ใน project เดียว คุยกันผ่าน private network |
| CI | GitHub Actions | ทุก PR ต้องผ่าน lint, typecheck, test, e2e |

## 3. วิธี Run Backend

> คู่มือรันในเครื่องแบบทีละขั้น (Docker, `.env`, test, e2e, error ที่เจอบ่อย): [docs/local-setup.md](docs/local-setup.md)

**ต้องมี:** Node 22.9+ (หรือ 24 เหมือน Dockerfile), pnpm 10 (`corepack enable`), Docker

```bash
git clone https://github.com/prapat-psm/assignment-omega-grit.git
cd assignment-omega-grit
pnpm install
cp .env.example .env              # แก้ ADMIN_TOKEN เป็นค่ายาวอย่างน้อย 16 ตัว
docker compose up -d postgres     # Postgres 16 ที่ localhost:5432 (มี DB booking และ booking_test)
pnpm --filter @omega/api db:migrate
pnpm --filter @omega/api db:seed  # 3 งาน งานละ 3 โซน มีที่นั่งถูกจองไว้แล้วบางส่วน
pnpm --filter @omega/api dev      # http://localhost:4000
```

ลองเรียก: `curl localhost:4000/health` ➝ `{"status":"ok",...}` และ `curl localhost:4000/events`

### Architecture

```
Browser (มือถือ)
   │  เรียกแค่ /api/* (same origin ไม่มี CORS)
   ▼
Next.js (web :3000) ── rewrites /api/* ──► Hono (api :4000) ──► PostgreSQL
                                              ▲  LISTEN seat_changes   │
                                              └──────── NOTIFY ◄───────┘
```

- Browser เรียก `/api/*` ของ web แล้ว Next.js ส่งต่อไปที่ api (`rewrites()` ใน `apps/web/next.config.ts`) จึงไม่ต้องตั้ง CORS และ api ไม่ต้องมี public URL
- Server Components ของ Next.js เรียก api ตรงผ่าน `API_URL`
- api ตอน start: ตรวจ env ➝ รัน migration ➝ ถ้า DB ว่างจะ seed ให้ ➝ เปิด port
- ขาด env ตัวไหน app จะหยุดทันทีพร้อมบอกชื่อ เช่น `Invalid or missing env: ADMIN_TOKEN`

### Data model

ราคาเก็บเป็น **สตางค์ (integer)** ไม่ใช้ float · เวลาเก็บ `timestamptz` แสดงผลเป็นเวลาไทย

```
events        id, slug (unique), title, artist, venue, starts_at, poster_url
zones         id, event_id, name (VIP/GOLD/SILVER), price_satang, color      ← "ประเภทบัตร" ในโจทย์
seats         id, event_id, zone_id, row_label, number   UNIQUE(zone_id, row_label, number)
seat_holds    seat_id (PK), hold_id, event_id, expires_at                     ← 1 ที่นั่ง hold ได้ครั้งเดียว
bookings      id, code (unique เช่น OMG-7K2Q9X), hold_id (unique), customer_name, email, phone,
              total_satang, payment_method CHECK IN ('promptpay','card','mobile_banking')
booking_seats booking_id, seat_id (UNIQUE), event_id                         ← 1 ที่นั่ง จองได้ครั้งเดียว
```

สถานะที่นั่งคำนวณตอนอ่าน ไม่ได้เก็บ: อยู่ใน `booking_seats` = `booked`, มี hold ที่ยังไม่หมดอายุ = `held`, นอกนั้น = `available`

### Booking logic

1. **Hold ที่นั่ง** `POST /holds { eventId, zoneId, seatIds }` (1-6 ที่นั่ง โซนเดียว) ใน transaction เดียว
   - ลบ hold ที่หมดอายุของที่นั่งเหล่านั้น
   - ถ้าที่นั่งไหนถูกจองแล้ว ➝ `409 SEATS_UNAVAILABLE`
   - `INSERT INTO seat_holds ... ON CONFLICT (seat_id) DO NOTHING` ถ้าได้ไม่ครบทุกที่ ➝ rollback ➝ `409`
   - commit ➝ `NOTIFY` ให้เครื่องอื่นเห็น ➝ คืน `holdId` กับ `expiresAt` (อีก 10 นาที)
2. **จ่ายเงิน (จำลอง) แล้วยืนยัน** `POST /bookings { holdId, customerName, email, phone, paymentMethod }`
   - ถ้า `holdId` นี้จองไปแล้ว คืน booking เดิม (กดซ้ำหรือ retry ก็ได้ booking เดียว)
   - lock hold (`FOR UPDATE`) ถ้าหมดเวลาแล้ว ➝ `410 HOLD_EXPIRED`
   - insert `bookings` + `booking_seats` ➝ ลบ hold ➝ commit ➝ `NOTIFY`
3. **ปล่อย hold** `DELETE /holds/:holdId` เมื่อผู้ใช้กดย้อนกลับ ส่วน hold ที่หมดอายุถือว่าว่างทันทีจาก `expires_at` และมีตัวกวาดทุก 30 วิ เพื่อแจ้ง realtime

### กันจองซ้ำยังไง

กันไว้ที่ **database** ไม่ใช่แค่ในโค้ด: `seat_holds.seat_id` เป็น primary key และ `booking_seats.seat_id` เป็น UNIQUE ถ้ามี 2 request แย่งที่นั่งเดียวกันพร้อมกัน Postgres จะยอมให้ insert ได้แค่แถวเดียว อีก request ได้ `409` ต่อให้โค้ดฝั่ง app มีบั๊ก DB ก็ยังกันไว้อีกชั้น ส่วน `bookings.hold_id` UNIQUE กันการกดยืนยันซ้ำ

### API

| Method | Path | ใช้ทำอะไร |
|---|---|---|
| GET | `/health` | healthcheck |
| GET | `/events` · `/events/:slug` | รายการงาน · รายละเอียด + โซน + จำนวนที่ว่าง |
| GET | `/events/:slug/zones/:zoneId/seats` | ที่นั่งทั้งหมดของโซนพร้อมสถานะ |
| GET | `/events/:slug/stream` | SSE: แจ้งเมื่อที่นั่งเปลี่ยนสถานะ |
| POST · GET · DELETE | `/holds` · `/holds/:holdId` | สร้าง · ดู · ปล่อย hold |
| POST · GET | `/bookings` · `/bookings/:code` | ยืนยันการจอง · ดู e-ticket (อีเมลและเบอร์ถูก mask) |
| POST | `/admin/reset` | ล้างข้อมูลแล้ว seed ใหม่ (header `x-admin-token`) |

Error ทุกตัวมีรูปแบบเดียว: `{ "error": { "code", "message", "details?" } }` (`VALIDATION` 400, `UNAUTHORIZED` 401, `NOT_FOUND` 404, `SEATS_UNAVAILABLE` 409, `HOLD_EXPIRED` 410, `INTERNAL` 500 ไม่มี stack หรือ SQL ใน body) · Postman collection: `docs/api/omega-concert.postman_collection.json`

## 4. วิธี Run Frontend

ให้ backend รันอยู่ก่อน (หัวข้อ 3) แล้วเปิดอีก terminal

```bash
pnpm --filter @omega/web dev      # http://localhost:3000
```

web อ่าน `API_URL` จาก `.env` ที่ root (ค่าเริ่มต้น `http://localhost:4000`) ตัวแปรนี้ต้องมีตอน build ด้วย เพราะ `rewrites()` เขียน URL ของ api ลงไปตอน build

ลองแบบ production: `pnpm --filter @omega/web build && pnpm --filter @omega/web start`

### Flow แต่ละหน้า

| หน้า | ทำอะไร |
|---|---|
| `/` | การ์ดงาน: poster, วันที่, ราคาเริ่มต้น |
| `/events/[slug]` | รายละเอียดงาน + ผังโซน (stage อยู่บน) + เลือกจำนวน 1-6 ใบ |
| `/events/[slug]/zones/[zoneId]?qty=N` | ผังที่นั่ง เลือกให้ครบ N ที่ ➝ "ยืนยัน N ที่นั่ง" สร้าง hold |
| `/checkout/[holdId]` | countdown 10:00 + สรุปราคา + ฟอร์มชื่อ อีเมล เบอร์ |
| `/checkout/[holdId]/payment` | จ่ายเงิน **จำลอง** (PromptPay, บัตร, mobile banking) ➝ ยืนยันการจอง |
| `/bookings/[code]` | จองสำเร็จ + QR + รหัสการจอง (e-ticket) |

### Realtime

หน้าผังที่นั่งเปิด `EventSource('/api/events/:slug/stream')` เมื่อมีคน hold หรือจอง api ส่ง event มาทันที ที่นั่งเปลี่ยนสี ถ้าที่นั่งที่เราเลือกไว้ถูกคนอื่นเอาไป ระบบจะเอาออกและแจ้ง toast ถ้า SSE ต่อไม่ได้ จะเปลี่ยนเป็น polling ทุก 5 วิ (ป้าย "อัปเดตสด" จะเปลี่ยนเป็นโหมด polling)

### Countdown

นับจาก `expiresAt` ของ server และชดเชยนาฬิกาเครื่องที่เดินไม่ตรงด้วย `serverNow` จาก response ไม่ได้ใช้ `Date.now()` ตรงๆ เมื่อหมดเวลา หรือ api ตอบ `410` จะแจ้ง "หมดเวลา" แล้วพากลับไปเลือกที่นั่งใหม่

### เมื่อมีปัญหา

เรียก api ไม่ได้หรือได้ 5xx ➝ แสดงข้อความพร้อมปุ่ม "ลองใหม่" (ไม่มีจอขาว) · ไม่พบงานหรือโซน ➝ หน้า 404

## 5. Run ทั้งระบบด้วย Docker Compose

```bash
cp .env.example .env              # ตั้ง ADMIN_TOKEN
docker compose up --build         # postgres + api + web
```

เปิด http://localhost:3000 · api ที่ http://localhost:4000 · api migrate และ seed ให้เองตอน start · ล้างข้อมูลทั้งหมด: `docker compose down -v`

Reset ข้อมูล demo ระหว่างใช้งาน:

```bash
curl -X POST -H "x-admin-token: $ADMIN_TOKEN" http://localhost:3000/api/admin/reset
```

## 6. Testing

```bash
docker compose up -d postgres     # integration test ใช้ Postgres จริง (DB booking_test)
pnpm lint && pnpm typecheck && pnpm test
pnpm test:coverage                # พร้อม coverage
```

| ชั้น | เครื่องมือ | ตัวอย่าง |
|---|---|---|
| Unit | Vitest | Zod schema, คำนวณราคา, mask อีเมลและเบอร์ |
| Integration | Vitest + Postgres จริง | ทุก route: 200, 400, 404, 409, 410, DB ล่ม ➝ 500 |
| Component | Vitest + Testing Library | ผังที่นั่งเลือกเกิน N ไม่ได้, countdown, ฟอร์ม |
| E2E | Playwright (iPhone 13) | flow เต็มจนได้ QR, 2 เครื่องเห็น realtime, api ล่มแล้วกดลองใหม่ |

**Concurrency test คืออะไร** (`apps/api/test/holds.concurrency.test.ts`): ยิง `POST /holds` ที่นั่งเดียวกัน 200 request พร้อมกันผ่าน connection pool 20 เส้น ให้ชนกันใน Postgres จริง ผลต้องได้ `201` แค่ 1 และ `409` อีก 199 เป็นหลักฐานว่าไม่มีการจองซ้ำ

**E2E:**

```bash
docker compose up -d --build --wait
pnpm e2e                          # ต้องตั้ง ADMIN_TOKEN ใน .env
```

## 7. Deploy (Railway)

1 project, 3 services คุยกันผ่าน private network และมีแค่ **web** ที่มี public domain

| Service | Source | Config | Variables |
|---|---|---|---|
| Postgres | Railway Postgres | - | - |
| `@omega/api` | repo นี้ | `/apps/api/railway.json` | `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `ADMIN_TOKEN`, `PORT=4000` |
| `@omega/web` | repo นี้ | `/apps/web/railway.json` | `API_URL=http://omegaapi.railway.internal:4000`, `PORT=3000` |

### Environment variables

ทุกตัวอยู่ใน [`.env.example`](.env.example) (มีคอมเมนต์) ในเครื่องใช้ `.env` ไฟล์เดียวที่ root ส่วน Railway ใส่ใน Variables ของแต่ละ service ห้าม commit ค่าจริง

| ตัวแปร | ใช้ที่ | ต้องมี? | ตอนไหน | ในเครื่อง | Railway |
|---|---|---|---|---|---|
| `DATABASE_URL` | api | ✅ | runtime | `postgres://booking:booking@localhost:5432/booking` | `${{Postgres.DATABASE_URL}}` |
| `ADMIN_TOKEN` | api, e2e | ✅ ≥16 ตัว | runtime | ค่าอะไรก็ได้ ≥16 ตัว | `openssl rand -hex 24` |
| `PORT` | api / web | ไม่ (api 4000, web 3000) | runtime | `4000` | api `4000`, web `3000` |
| `API_URL` | web | ✅ | **build** + runtime | `http://localhost:4000` | `http://omegaapi.railway.internal:4000` |
| `DATABASE_URL_TEST` | api tests | เฉพาะ `pnpm test` | test | `…/booking_test` | ไม่ใส่ |
| `ALLOW_SEED` | `db:seed` | ไม่ | script | - | ไม่ใส่ |
| `E2E_BASE_URL`, `E2E_VIDEO`, `E2E_CHROMIUM_PATH` | e2e | ไม่ | test | ดู `.env.example` | ไม่ใส่ |

- `NODE_ENV`, `HOSTNAME` Dockerfile ตั้งให้แล้ว ไม่ต้องใส่
- `API_URL` บน Railway ใช้ private host ของ api ตรง ๆ (ดูได้ที่ api ➝ Settings ➝ Networking ➝ Private Networking) ชัวร์กว่า reference `${{@omega/api.RAILWAY_PRIVATE_DOMAIN}}` เพราะชื่อ service มี `@` กับ `/` ใช้ `http://` และต้องมี `:4000`
- api ต้องตั้ง `PORT=4000` เอง ถ้าไม่ตั้ง Railway จะให้ฟังที่ `8080` แล้ว web ต่อไม่ติด
- แก้ `API_URL` แล้วต้อง Redeploy web เพราะค่าถูกฝังตอน build

### Error ที่เจอบ่อยตอน deploy

| อาการ | สาเหตุ | แก้ |
|---|---|---|
| api: `Invalid or missing env: DATABASE_URL, ADMIN_TOKEN` | ยังไม่ได้ใส่ Variables | ใส่ตามตารางด้านบน |
| api: `ECONNREFUSED 127.0.0.1:5432` | `DATABASE_URL` เป็นค่า localhost จาก `.env` | เปลี่ยนเป็น `${{Postgres.DATABASE_URL}}` |
| web: Build failed / `Invalid or missing env: API_URL` | ไม่มี `API_URL` หรือค่าผิดรูปแบบ (reference ว่าง ➝ `http://:4000`) | ตั้ง `API_URL=http://omegaapi.railway.internal:4000` แล้ว Redeploy web |
| api log: `listening on :8080` | ไม่ได้ตั้ง `PORT` | ตั้ง `PORT=4000` แล้ว redeploy api |
| web build ไม่ได้ใช้ Dockerfile | ไม่ได้ตั้ง Config-as-code | Settings ➝ Config-as-code ➝ `/apps/web/railway.json` |

- `railway.json` บอก Dockerfile ที่ใช้, healthcheck (`/health` ของ api) และ watch paths (แก้ web ไม่ต้อง build api ใหม่)
- `API_URL` เป็น build arg ด้วย Railway ส่งให้เองเพราะ `apps/web/Dockerfile` ประกาศ `ARG API_URL`
- api ฟังทั้ง IPv4 และ IPv6 (ค่าเริ่มต้นของ Node) จึงใช้ private network ของ Railway ได้
- Production deploy จาก branch `main` เท่านั้น (`develop` ➝ PR ➝ `main`)
- แพ็กเกจฟรีของ Railway service จะหลับเมื่อไม่มีคนใช้ request แรกหลังหลับจะช้ากว่าปกติ

## 8. Scaling to 100k users (แนวคิด ไม่ได้สร้าง)

ระบบตอนนี้ **ถูกต้อง** (ไม่มีจองซ้ำ) แต่ยัง **ไม่รองรับ** คน 100k พร้อมกัน คอขวดคือ connection ของ Postgres (~100), แถวที่นั่งยอดนิยมถูกแย่งกัน, และ api มี instance เดียว

```
ผู้ใช้ ─► CDN (หน้าเว็บ + ผังที่นั่ง) ─► Waiting room ─► API (หลาย instance) ─► Redis (hold)
                                                         │                   └► PgBouncer ─► Postgres (เฉพาะ booking)
                                                         └── SSE fan-out ◄── Redis pub/sub
```

| ขั้น | ทำอะไร | แก้คอขวดไหน |
|---|---|---|
| 1. Virtual waiting room | ปล่อยคนเข้าทีละ N คนต่อนาที (เช่น Queue-it, Cloudflare Waiting Room) | คุมจำนวนคนที่ถึง api ให้อยู่ในระดับที่ระบบรับได้ |
| 2. Hold ใน Redis | `SET seat:{id} {holdId} NX EX 600` แทนตาราง `seat_holds` | Postgres รับแค่ booking ที่ยืนยันแล้ว เขียนน้อยลงมาก |
| 3. ผังที่นั่งจาก CDN | ส่งผังแบบ static ส่วนสถานะว่างส่งผ่าน Redis + SSE fan-out | ไม่ต้องอ่าน DB ทุกครั้งที่มีคนเปิดผัง |
| 4. API stateless + autoscale | หลาย instance หลัง load balancer + PgBouncer | ไม่ติด instance เดียว และ connection ไม่ล้น |
| 5. กันบอท | rate limit, captcha, จำกัดจำนวนบัตรต่อบัตรประชาชน | บอทไม่แย่งที่นั่งและไม่กินทรัพยากร |

## 9. Production: แยกเป็น polyrepo

assignment นี้ใช้ monorepo เพราะทำคนเดียวและเวลาสั้น ถ้าเป็นงานจริงหลายทีม จะแยกเป็น `booking-web`, `booking-api` (เจ้าของ DB migration), `booking-contracts` (OpenAPI spec + client ที่ generate ออกมา) และ `booking-infra` แล้วให้ FE กับ BE ตกลงกันผ่าน contract ที่มี version แทนการ import โค้ดกันตรงๆ ถ้ามี breaking change CI จะพังก่อนขึ้น production

รายละเอียด: [docs/production-polyrepo.md](docs/production-polyrepo.md)

## 10. ทำงานยังไง และตัดสินใจอะไรบ้าง

```
โจทย์ ➝ research ระบบจริงในไทย ➝ design spec ➝ plan 11 tasks ➝ ทีละ task: TDD ➝ PR ➝ CI + AI coach ➝ merge develop
➝ release PR develop ➝ main ➝ tag ➝ Railway ➝ smoke test ➝ แก้ bug ➝ release ใหม่
```

| เอกสาร | อ่านเมื่อ |
|---|---|
| [docs/decisions.md](docs/decisions.md) | อยากรู้ว่าทำไมเลือก stack, วิธีกันจองซ้ำ, SSE, Railway และยอมแลกอะไร |
| [docs/timeline.md](docs/timeline.md) | ลำดับงาน 11 tasks, PR ทุกตัว, deploy และ bug ที่เจอหลัง deploy |
| [docs/coach-lessons.md](docs/coach-lessons.md) | สิ่งที่ AI coach ชี้ในแต่ละ PR และเราทำอะไรกับมัน |
| [docs/superpowers/specs/](docs/superpowers/specs/) · [plans/](docs/superpowers/plans/) | design spec และ plan ฉบับเต็ม |
| [docs/conventions/](docs/conventions/) | กติกา branch, commit, PR, version |
