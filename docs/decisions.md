# Decisions log (ADR แบบย่อ)

บันทึกการตัดสินใจหลักของโปรเจค: ทำไมเลือกแบบนี้ ทางเลือกอื่นคืออะไร และยอมแลกอะไร
เรียงตามลำดับที่ตัดสินใจ · ลำดับงานทั้งหมดดู [timeline.md](timeline.md) · บทเรียนจาก AI coach ดู [coach-lessons.md](coach-lessons.md)

| # | เรื่อง | เลือก |
|---|---|---|
| 1 | ขอบเขตงาน | Level 2: flow ครบ + กันจองซ้ำ + hold 10 นาที |
| 2 | โครง repo | pnpm monorepo: `web` + `api` + `shared` |
| 3 | Stack | Next.js 16 · Hono · Drizzle · PostgreSQL 16 · Zod |
| 4 | กันจองซ้ำ | constraint ของ DB (PK / UNIQUE) + concurrency test |
| 5 | Hold ที่นั่ง | ตาราง `seat_holds` หมดอายุ 10 นาที |
| 6 | ยืนยันการจอง | idempotent ด้วย `hold_id` UNIQUE |
| 7 | Realtime | Postgres `LISTEN/NOTIFY` ➝ SSE + polling fallback |
| 8 | ต่อ web กับ api | Next.js `rewrites()` same origin ไม่มี CORS |
| 9 | Payment | หน้าจ่ายเงินจำลอง + QR e-ticket |
| 10 | Deploy | Railway: web + api + Postgres, private network |
| 11 | คุณภาพ | TDD + CI (lint, typecheck, coverage, e2e WebKit, Sonar) + AI coach |
| 12 | Git flow | work ➝ `develop` (UAT) ➝ `main` (prod), commit แยก layer |
| 13 | Version | version เดียวทั้ง monorepo, bump เฉพาะ release PR |
| 14 | Auth | ยังไม่ทำ วางแผนไว้ (email OTP) |
| 15 | Scale 100k | อธิบายใน README ไม่สร้าง |

---

## 1. ขอบเขต: Level 2

- **บริบท:** โจทย์ขอ flow เลือกงาน ➝ ประเภท ➝ ที่นั่ง ➝ จองสำเร็จ + PostgreSQL + README มีเวลา ~4 วัน
- **ตัดสินใจ:** ทำโจทย์ครบ แล้วเพิ่มสิ่งที่ระบบขายตั๋วจริงต้องมี: ห้ามจองซ้ำ (มี test พิสูจน์), hold 10 นาที, realtime, QR, deploy จริง
- **ทำไม:** โจทย์ขายตั๋วยากที่ "คนแย่งที่นั่งเดียวกัน" ไม่ใช่ CRUD จึงลงแรงตรงนั้น (บทเรียน Coldplay 2017 ขายที่นั่งซ้ำ, Thai Ticket Major ล่มก่อนใช้ queue)
- **ไม่ทำ:** login, จ่ายเงินจริง, admin, Redis, waiting room จริง
- **กันพัง:** ลำดับตัดของถ้าไม่ทัน: SSE ➝ e2e ➝ payment เหลือ PromptPay ➝ QR · ห้ามตัด hold, booking, deploy

## 2. โครง repo: monorepo

| ทางเลือก | ข้อดี | ข้อเสีย |
|---|---|---|
| **A. Monorepo web + api** ✅ | backend/frontend แยกชัดตามโจทย์, ใช้ Zod/type ชุดเดียว | config มากกว่า |
| B. Next.js ตัวเดียว | เร็วสุด | ตอบไม่ชัดว่า "backend อยู่ไหน" |
| C. Go + Next.js | ดูเก่ง | ภาษาใหม่, share type ไม่ได้ |

```ts
// packages/shared: schema เดียว ใช้ทั้ง validate ฝั่ง api และเป็น type ฝั่ง web
export const CreateHoldRequest = z.object({
  eventId: z.uuid(),
  zoneId: z.uuid(),
  seatIds: z.array(z.uuid()).min(1).max(MAX_SEATS_PER_BOOKING), // 1-6 ที่นั่ง
});
export type CreateHoldRequest = z.infer<typeof CreateHoldRequest>
```

- **ถ้าเป็นงานจริงหลายทีม:** แยก polyrepo + contract (OpenAPI) ที่มี version ดู [production-polyrepo.md](production-polyrepo.md)

## 3. Stack

| ส่วน | เลือก | เหตุผลสั้น |
|---|---|---|
| Web | Next.js 16 App Router + Tailwind v4 | Server Components โหลดเร็วบนมือถือ, ถนัดที่สุด |
| API | Hono | เล็ก test ง่ายด้วย `app.request()` ไม่ต้องเปิด port |
| DB | PostgreSQL 16 + Drizzle | constraint กันซ้ำ + `LISTEN/NOTIFY` ไม่ต้องมี Redis |
| Validation | Zod | ตัวเดียวได้ทั้ง runtime check และ type |
| Test | Vitest + Testing Library + Playwright | ภาษาเดียวทุกชั้น |

- ราคาเก็บเป็น **สตางค์ (integer)** ไม่ใช้ float · เวลาเป็น `timestamptz`

## 4. กันจองซ้ำที่ database

- **ปัญหา:** 2 คนกดที่นั่งเดียวกันพร้อมกัน ถ้าเช็กในโค้ด (`SELECT` แล้วค่อย `INSERT`) จะ race ได้
- **ตัดสินใจ:** ให้ DB เป็นด่านสุดท้าย
  - `seat_holds.seat_id` = PRIMARY KEY ➝ 1 ที่นั่ง hold ได้ครั้งเดียว
  - `booking_seats.seat_id` = UNIQUE ➝ 1 ที่นั่ง จองได้ครั้งเดียว
  - composite FK กันที่นั่งข้ามงาน/โซน

```sql
INSERT INTO seat_holds (seat_id, hold_id, event_id, expires_at) VALUES ...
ON CONFLICT (seat_id) DO NOTHING;   -- ได้ไม่ครบทุกที่ ➝ ROLLBACK ➝ 409 SEATS_UNAVAILABLE
```

- **หลักฐาน:** `apps/api/test/holds.concurrency.test.ts` ยิง 200 request ที่นั่งเดียวกันพร้อมกัน ต้องได้ `201` = 1 และ `409` = 199
- **แลก:** ต้องเขียน transaction เอง แต่ต่อให้โค้ดมีบั๊ก DB ก็ยังกันไว้

## 5. Hold 10 นาที

- **ทำไม:** ทุกเจ้าในไทย (TTM, Eventpop) จำกัดเวลาจ่าย ไม่งั้นคนกดค้างไว้แล้วไม่จ่าย
- **วิธี:** แถวต่อที่นั่งใน `seat_holds` มี `expires_at` · สถานะที่นั่ง **คำนวณตอนอ่าน** (booked / held ที่ยังไม่หมด / available) จึงไม่ต้องมี cron เพื่อความถูกต้อง มีแค่ตัวกวาดทุก 30 วิ ไว้แจ้ง realtime
- **Countdown:** นับจาก `expiresAt` ของ server ชดเชยนาฬิกาเครื่องด้วย `serverNow` ไม่ใช้ `Date.now()` ตรงๆ
- **ทางเลือกที่ไม่เลือก:** ตาราง `holds` กลาง (TTL ต่อ hold ง่ายกว่า แต่ต้อง join + lock เพิ่ม), Redis `SET NX EX` (ใช้ตอน scale ดู §15)

## 6. ยืนยันการจองแบบกดซ้ำได้ booking เดียว (idempotent)

- **ปัญหา:** มือถือเน็ตหลุด ผู้ใช้กดจ่ายซ้ำ ห้ามได้ 2 booking
- **วิธี 3 ชั้น:** เช็กว่า `hold_id` นี้จองแล้วหรือยัง ➝ lock ที่นั่งเรียง id (`FOR UPDATE`) ➝ `bookings.hold_id` UNIQUE รับประกันตอนพลาด
- hold หมดอายุ ➝ `410 HOLD_EXPIRED` · test ยิง 10 request พร้อมกัน ต้องได้ 1 แถว
- **ส่งซ้ำแต่ข้อมูลต่าง:** คืน booking เดิม (ไม่ error แบบ Stripe) เพราะ `holdId` เป็น UUID ที่มีแค่ browser คนที่ hold รู้

## 7. Realtime: SSE + polling fallback

| ทางเลือก | ทำไมไม่/ทำไมเลือก |
|---|---|
| **SSE** ✅ | ข้อมูลไหลทางเดียว server ➝ browser พอ, ผ่าน proxy/rewrite ได้, `EventSource` reconnect เอง |
| WebSocket | สองทาง เกินความจำเป็น, ต้องจัดการ upgrade ผ่าน proxy |
| Polling อย่างเดียว | ง่ายแต่ช้า 5 วิ |

```
hold/booking commit ➝ NOTIFY seat_changes ➝ api LISTEN ➝ ส่ง event ให้ทุก stream ของงานนั้น ➝ ที่นั่งเปลี่ยนสี
```

- **Fallback:** SSE ต่อไม่ได้ ➝ polling ทุก 5 วิ (anti-goal: ของเสริมต้องพังแบบไม่ทำให้ demo พัง)
- **บทเรียน:** รอ `LISTEN` พร้อมก่อนเปิด stream ไม่งั้น event หายเงียบ · ใส่ `Cache-Control: no-transform` บน stream ไม่งั้น proxy ของ Next.js gzip แล้วกัก event ไว้

## 8. web คุย api ผ่าน Next.js rewrites

```ts
// apps/web/next.config.ts
async rewrites() {
  return [{ source: '/api/:path*', destination: `${API_URL}/:path*` }];
}
```

- browser เรียกแค่ `/api/*` same origin ➝ **ไม่ต้องตั้ง CORS** และ api **ไม่ต้องมี public URL** (อยู่ใน private network)
- **แลก:** `API_URL` ถูกฝังตอน build ต้อง build แยกต่อ environment · ถ้าอยากได้ image เดียวหลาย env ให้ย้ายเป็น route handler `/api/[...path]` อ่านตอน runtime

## 9. Payment จำลอง + QR e-ticket

- หน้าเลือกวิธีจ่าย (PromptPay / บัตร / mobile banking) ไม่ตัดเงินจริง มีป้าย "จำลอง" · เก็บ `payment_method` (มี CHECK constraint)
- e-ticket: QR encode URL `/bookings/{code}` · อีเมล/เบอร์ถูก mask
- ฟอร์มติดต่อ: react-hook-form + Zod schema จาก `shared` ข้อความ error ภาษาไทย

## 10. Deploy: Railway

- 1 project 3 service (web, api, Postgres) · มีแค่ web ที่มี public domain · api ต่อผ่าน `omegaapi.railway.internal:4000`
- api ตอน start: ตรวจ env (Zod) ➝ migrate ➝ seed ถ้า DB ว่าง ➝ เปิด port · ขาด env จะหยุดทันทีพร้อมบอกชื่อ
- **บทเรียนจาก deploy จริง:**
  - ชื่อ service `@omega/api` ทำให้ reference `${{api.RAILWAY_PRIVATE_DOMAIN}}` ว่าง ➝ `API_URL` เป็น `http://:4000` ➝ web build พัง ➝ ใช้ private host ตรงๆ
  - ไม่ตั้ง `PORT` ➝ Railway ให้ 8080 web ต่อไม่ติด ➝ ตั้ง `PORT=4000`
  - `DATABASE_URL` ต้องเป็น `${{Postgres.DATABASE_URL}}` ไม่ใช่ localhost
  - มี test ว่า `.env.example` ต้องผ่าน env schema เสมอ กันเอกสารกับโค้ดไม่ตรงกัน

## 11. คุณภาพ: TDD + CI + AI coach

- เขียน test ก่อนโค้ด (superpowers workflow: TDD ➝ verification ➝ code review)
- CI ทุก PR: ESLint ➝ typecheck ➝ Vitest + coverage (functions ≥ 95%, branches ≥ 90%, ตั้งใน `vitest.config.ts` แต่ละ package) ➝ SonarQube ➝ e2e Playwright บน **WebKit iPhone 13** (engine เดียวกับ Safari บน iPhone) ผ่าน docker compose ครบ 3 service
- e2e เก็บวิดีโอ + screenshot ทุกเทสเป็นหลักฐาน 14 วัน
- **AI coach** (`coach-review.yml`) รีวิวทุก PR ให้ "บทเรียน senior" + "คำถามชวนคิด" แล้วบันทึกว่า apply / answer ไว้ใน [coach-lessons.md](coach-lessons.md)

## 12. Git flow + commit แยก layer

```
feature/seat-map ─PR (rebase)─▶ develop (UAT) ─PR release (merge commit)─▶ main (Production ➝ Railway)
```

- commit 1 ตัว = 1 layer (`shared`, `db`, `service`, `api-route`, `hook`, `component`, `page`) revert/cherry-pick ได้สะอาด
- PR title มี type (`feature` / `fix` / `hotfix` / `cosmetic`, งาน docs/CI ใช้ `docs` / `chore` / `ci`) + คำอธิบายภาษาไทย: ทำอะไร / ทำไม / ผลเทส ดู `docs/conventions/pull-requests.md`
- ทุก PR ที่แตะ API ต้องอัปเดต Postman collection (success + ทุก error)
- repo เป็น GitHub Free ใช้ branch protection ไม่ได้ ➝ ใช้ CI job `branch-policy` กัน PR ตรงเข้า `main` แทน

## 13. Version เดียวทั้ง monorepo

- `package.json` ที่ root เป็นต้นทางเดียว · bump เฉพาะใน release PR · CI ติด tag `vX.Y.Z` + GitHub Release เอง
- ทำไมไม่แยก version ต่อ package: web กับ api deploy คู่กันเสมอ, `shared` ไม่ได้ publish
- Release: v0.1.0 (12 ธ.ค.) ➝ v0.2.0 (14 ธ.ค. เช้า, deploy แรก) ➝ v0.3.0 (14 ธ.ค., fix หลัง deploy) ➝ v0.3.1 (15 ธ.ค., layout 1440px + skeleton) ➝ v1.0.0 (15 ธ.ค., flow ครบ พร้อม demo)

## 14. Auth: วางแผนแต่ยังไม่ทำ

- โจทย์ไม่ได้ขอ และเสี่ยงทำให้ flow หลักไม่เสร็จ (anti-goal)
- แผน: Better Auth + email OTP ใน api, ผูก booking ด้วย `lower(email)` เพื่อดู "ตั๋วของฉัน", ส่งอีเมลผ่าน Resend HTTP (Railway บล็อก SMTP)

## 15. Scale 100k users: อธิบาย ไม่สร้าง

- ตอนนี้ **ถูกต้อง** แต่ยัง **ไม่รองรับ** 100k พร้อมกัน คอขวด: connection Postgres (~100), แถวที่นั่งยอดนิยม, api instance เดียว
- ทางแก้ตามลำดับ: waiting room ➝ hold ใน Redis (`SET NX EX`) ➝ ผังที่นั่งจาก CDN + SSE fan-out ผ่าน Redis pub/sub ➝ api stateless + PgBouncer ➝ กันบอท
- รายละเอียดใน README §8

---

## บทเรียนที่เจอระหว่างทาง (เอาไปตอบ Q&A)

| เจออะไร | สาเหตุ | แก้ยังไง |
|---|---|---|
| ปุ่ม "กำลังล็อกที่นั่ง" ค้างหลังกลับมาเปลี่ยนที่นั่ง | `cacheComponents` ของ Next 16 เก็บหน้าที่ออกไปแล้วไว้ใน `<Activity hidden>` และคืน state เดิมตอนกลับมา | reset state ชั่วคราวใน cleanup ของ `useLayoutEffect` และเช็กใหม่ใน `useEffect` (รันใหม่ทุกครั้งที่หน้าแสดง) |
| กด back หลังจ่ายเงินแล้วกลับไปหน้าจ่ายได้อีก | สาเหตุเดียวกัน | จำในแท็บว่า hold นี้จบแล้ว (จ่ายแล้ว/คืนแล้ว) แล้วพาออกจาก checkout + e2e ครอบไว้ |
| skeleton หน้า 2 ไม่ render | import ค่าจาก component ฝั่ง client มาใช้ใน server | ย้าย `ZONE_WIDTHS` ไป module ธรรมดา `lib/zone-layout` |
| เปิดหน้า 2-5 ตรงๆ แล้วเห็น skeleton หน้าแรกก่อน (หน้า 3 เห็น 3 ชั้น) | `loading.tsx` ของหน้าแม่ครอบหน้าลูกด้วย และ `cacheComponents` ตัด static shell ที่ boundary ชั้นนอกสุดเหนือ param ที่ยังไม่รู้ | ย้ายหน้าที่มีหน้าลูกเข้า route group `(home)`, `(event)`, `(form)` ให้ 1 หน้า = skeleton ชั้นเดียว (URL เดิม) |
| skeleton โหลดเสร็จแล้วเนื้อหายังขยับ | แท่ง skeleton สูงตายตัว (h-4, h-7) ไม่เท่า line-height จริงของ text | `SkeletonText` รับ text class จริง แล้ววัดด้วย Playwright ที่ 375/1440 จนไม่มีอะไรขยับเกิน 1px |
| ชื่องานหลุดลงมาทับผังโซนบนจอกว้าง | container ใน cover ใช้ `size-full` ซึ่ง WebKit คิดความสูงจาก aspect 16:9 (810px) ไม่ใช่ `max-h` 420px | ใช้ `absolute inset-0` แทน |
| SSE ไม่ไหลผ่าน proxy | gzip กัก stream | `Cache-Control: no-transform` บน stream + e2e พิสูจน์ผ่าน proxy จริง |
| web build พังบน Railway | `API_URL` ว่าง (ดู §10) | ใช้ private host ตรงๆ + env schema ตอน build |
