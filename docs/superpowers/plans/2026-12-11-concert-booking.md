# Concert Ticket Booking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mobile-first concert booking web app (event ➝ zone ➝ seat map + qty ➝ booked) with no double booking, deployed on Railway for a live demo on 2026-12-15 19:00 Asia/Bangkok.

**Architecture:** pnpm monorepo: `apps/api` (Hono + Drizzle + postgres.js) owns the DB; `apps/web` (Next.js App Router) proxies `/api/*` to the api via `rewrites()`; `packages/shared` holds Zod schemas, types and pure helpers used by both. Double booking is blocked by DB constraints inside transactions; realtime seat status uses Postgres LISTEN/NOTIFY ➝ SSE with polling fallback.

**Tech Stack:** Node 24, pnpm workspaces, TypeScript (strict), Hono, Drizzle ORM + drizzle-kit, postgres.js, PostgreSQL 16, Zod, Next.js App Router, Tailwind CSS, `qrcode`, Vitest, Testing Library, Playwright, ESLint + Prettier, Docker Compose, GitHub Actions, Railway.

**Spec:** `docs/superpowers/specs/2026-12-11-concert-booking-design.md` (read it first). Production notes: `docs/production-polyrepo.md`.

## Global Constraints

- Prices are integer satang everywhere (`price_satang`, `total_satang`); never floats. Display as `฿6,500`.
- Timestamps `timestamptz`; display in `Asia/Bangkok`.
- Hold TTL = 10 minutes (`HOLD_TTL_MS = 600_000`). Max 6 seats per booking (`MAX_SEATS_PER_BOOKING = 6`). One zone per booking.
- All zones are numbered seats. No standing zones, no login, no real payment: payment page is a **mock** (spec §12.2), banner "โหมดจำลอง ไม่มีการตัดเงินจริง".
- Error body shape is always `{ error: { code, message, details? } }`. Codes: `VALIDATION` 400, `UNAUTHORIZED` 401, `NOT_FOUND` 404, `SEATS_UNAVAILABLE` 409, `HOLD_EXPIRED` 410.
- Booking page masks PII: email `so***@example.com`, phone `08*****678` (keep first 2 and last 3 digits).
- Seed uses fictional artist names only.
- Env validated with Zod at process start (crash with the missing var name). api: `DATABASE_URL`, `PORT` (default 4000), `ADMIN_TOKEN`. web: `API_URL` (needed at build time too).
- Every extra (SSE, QR, e2e) must degrade safely: SSE failure ➝ polling every 5 s.
- Commits split by layer, types `feature|cosmetic|fix|hotfix|test|docs|chore|ci`: see `docs/conventions/commits.md` (skill `.claude/skills/commit`). Each task ends with a PR per `docs/conventions/pull-requests.md` (skill `.claude/skills/pr`); CI + AI coach review run on it.
- Every `vitest.config.ts` sets `coverage: { provider: 'v8', include: ['src/**'], reporter: ['text', 'json-summary', ['lcov', { projectRoot: '../..' }]], thresholds: { functions: 80 } }` (web: only `src/components`, `src/lib`, `src/hooks` and the `src/app` error/loading/not-found files; pages are covered by e2e). Keep the `lcov` reporter: SonarQube Cloud reads it (`sonar-project.properties`), and any file vitest does not measure must be listed in `sonar.coverage.exclusions`. Add `@vitest/coverage-v8`.

## Review Focus

1. **Hold expires while user is on checkout** ➝ submit returns 410, UI says "หมดเวลา" and returns to seat map (test in Task 5 + Task 9).
2. **User goes back from checkout and re-picks** ➝ old hold must be released, not block their own seats for 10 min (test in Task 4: `DELETE /holds/:id` frees seats; Task 9: back button calls it).
3. **Seat ids from another zone/event, or duplicates, in `POST /holds`** ➝ 400 `VALIDATION`, nothing held (tests in Task 4).
4. **Double submit / retry of `POST /bookings`** ➝ same booking code, one row (test in Task 5).
5. **Payment page opened in a new tab / after storage cleared** ➝ no contact data, redirect to `/checkout/{holdId}` instead of a broken form; hold that expires during the 1.5 s fake processing ➝ 410 path, never a success screen (tests in Task 9).
6. **Client clock skew** ➝ countdown uses server `expiresAt` offset by `serverNow` from the hold response, not raw `Date.now()` (test in Task 9 `Countdown`).

---

## File Structure

```
package.json  pnpm-workspace.yaml  tsconfig.base.json  eslint.config.mjs  .prettierrc
docker-compose.yml  .env.example  .github/workflows/ci.yml  README.md
packages/shared/src/{schemas.ts, money.ts, mask.ts, booking-code.ts, constants.ts, index.ts}
packages/shared/test/*.test.ts
apps/api/src/
  env.ts                 Zod env
  db/schema.ts           Drizzle tables
  db/client.ts           createDb(url) -> { db, sql }
  db/seed.ts             seed(db) + CLI entry
  lib/errors.ts          ApiError class + onError handler
  services/seats.ts      seat status queries
  services/holds.ts      createHold / getHold / releaseHold / sweepExpiredHolds
  services/bookings.ts   confirmBooking / getBookingByCode
  realtime/notifier.ts   notifySeatChange + subscribe (LISTEN)
  routes/{events,holds,bookings,stream,admin}.ts
  app.ts                 createApp(deps) -> Hono
  index.ts               serve + migrate + sweeper interval
apps/api/test/{helpers.ts, events.test.ts, holds.test.ts, holds.concurrency.test.ts, bookings.test.ts, admin.test.ts}
apps/api/drizzle/        generated migrations
apps/api/Dockerfile
apps/web/src/
  env.ts
  lib/api.ts             serverApi (API_URL) + clientApi (/api)
  lib/format.ts          date formatting Asia/Bangkok
  components/{EventCard, ZoneMap, QtyPicker, SeatMap, SeatButton, StickyBar, Countdown, Toast, TicketQr}.tsx
  hooks/useSeatStream.ts SSE + polling fallback
  app/page.tsx
  app/events/[slug]/page.tsx
  app/events/[slug]/zones/[zoneId]/page.tsx
  app/checkout/[holdId]/page.tsx
  app/checkout/[holdId]/payment/page.tsx
  app/bookings/[code]/page.tsx
apps/web/test/*.test.tsx   apps/web/e2e/booking.spec.ts   apps/web/Dockerfile
```

---

### Task 1: Monorepo scaffold + shared package

**Files:**
- Create: root `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.mjs`, `.prettierrc`, `.gitignore`, `.env.example`, `docker-compose.yml` (postgres only for now). `.github/workflows/ci.yml` already exists (it skips until `pnpm-lock.yaml` exists)
- Create: `packages/shared/src/*`, `packages/shared/test/*.test.ts`, `packages/shared/package.json` (name `@omega/shared`, `exports` → `src/index.ts`, consumed as TS source)

**Interfaces — Produces (`@omega/shared`):**
- Constants: `HOLD_TTL_MS = 600_000`, `MAX_SEATS_PER_BOOKING = 6`
- `formatSatang(satang: number): string` → `"฿6,500"` (no decimals when whole baht, else `"฿6,500.50"`)
- `maskEmail(email: string): string`, `maskPhone(phone: string): string`
- `generateBookingCode(): string` → `OMG-` + 6 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`
- Zod schemas + inferred types: `SeatStatus` (`'available'|'held'|'booked'`), `EventSummary {id, slug, title, artist, venue, startsAt, posterUrl, minPriceSatang}`, `ZoneWithAvailability {id, name, priceSatang, color, sortOrder, totalSeats, availableSeats}`, `EventDetail = EventSummary & {description, zones}`, `Seat {id, rowLabel, number, status}`, `CreateHoldRequest {eventId, zoneId, seatIds}` (uuid[], 1..6, unique), `Hold {holdId, eventId, zoneId, seats: {id,rowLabel,number}[], zone: {name, priceSatang}, totalSatang, expiresAt, serverNow}`, `PaymentMethod` (`'promptpay'|'card'|'mobile_banking'`), `CreateBookingRequest {holdId, customerName (1..100 chars, trimmed), email, phone (/^0\d{8,9}$/), paymentMethod}`, `ContactInfo = Omit<CreateBookingRequest,'holdId'|'paymentMethod'>`, `Booking {code, event: EventSummary, zone: {name}, seats: {rowLabel, number}[], customerName, emailMasked, phoneMasked, totalSatang, paymentMethod, createdAt}`, `SeatChangeEvent {eventId, seatIds, status}`, `ApiErrorBody`

- [ ] **Step 1:** Init workspace (`pnpm init`, workspace globs `apps/*`, `packages/*`), root `"packageManager": "pnpm@<version>"` (CI reads it), root scripts: `lint`, `typecheck` (`pnpm -r typecheck`), `test` (`pnpm -r test`), `test:coverage` (`pnpm -r test:coverage`, each package: `vitest run --coverage`), `e2e` (`pnpm --filter @omega/web e2e`, added in Task 10), `format`. `docker-compose.yml` with `postgres:16-alpine`, user/pass/db `booking`, port 5432, volume `pgdata`, healthcheck `pg_isready`. Add a second database `booking_test` via an init SQL mount.
- [ ] **Step 2: Write failing tests** in `packages/shared/test/`:
  - `formatSatang(650000) === "฿6,500"`, `formatSatang(650050) === "฿6,500.50"`, `formatSatang(0) === "฿0"`
  - `maskEmail("somchai@example.com") === "so***@example.com"`, `maskEmail("a@x.io") === "***@x.io"` (never show the whole local part)
  - `maskPhone("0812345678") === "08*****678"`
  - `generateBookingCode()` matches `/^OMG-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/`; 1,000 calls produce > 990 unique values
  - `CreateHoldRequest.safeParse` rejects 0 seats, 7 seats, duplicate seatIds, non-uuid; accepts 1–6 unique uuids
  - `CreateBookingRequest` rejects `phone: "12345"`, bad email, blank name; trims name
- [ ] **Step 3:** Run `pnpm --filter @omega/shared test` → FAIL (modules missing).
- [ ] **Step 4:** Implement the modules listed in Interfaces. `generateBookingCode` uses `crypto.getRandomValues`.
- [ ] **Step 5:** Run tests → PASS. Run `pnpm lint && pnpm typecheck` → clean.
- [ ] **Step 6:** Run `pnpm test:coverage` locally → passes the functions threshold. Push; CI job `quality` (lint, typecheck, test:coverage with postgres `booking_test`) turns on by itself and must be green.
- [ ] **Step 7:** Commit (split by layer) `chore(config): scaffold monorepo` + `feature(shared): constants, formatters and schemas`.

### Task 2: API database schema, migrations, seed, test harness

**Files:**
- Create: `apps/api/package.json` (`@omega/api`), `apps/api/tsconfig.json`, `apps/api/vitest.config.ts` (`pool: 'forks'`, `fileParallelism: false`), `apps/api/drizzle.config.ts`, `apps/api/src/env.ts`, `src/db/schema.ts`, `src/db/client.ts`, `src/db/seed.ts`, `apps/api/test/helpers.ts`, `apps/api/test/seed.test.ts`

**Interfaces:**
- Consumes: `@omega/shared` types.
- Produces:
  - Tables exactly as spec §9: `events`, `zones`, `seats` (UNIQUE `(zone_id,row_label,number)`), `seat_holds` (`seat_id` PK, index on `hold_id`, `expires_at`), `bookings` (`code` UNIQUE, `hold_id` UNIQUE, `payment_method` text with CHECK in `promptpay|card|mobile_banking`), `booking_seats` (`seat_id` UNIQUE). All ids `uuid default gen_random_uuid()`.
  - `createDb(url: string): { db: DrizzleDb; sql: postgres.Sql }`
  - `seed(db: DrizzleDb): Promise<void>` — truncates all tables then inserts 3 fictional events; each event zones VIP ฿6,500 (rows A–D × 10), GOLD ฿4,500 (rows E–J × 12), SILVER ฿2,500 (rows K–R × 14); pre-books ~10% of seats via `bookings`/`booking_seats` with fixed code prefix `SEED-`.
  - `test/helpers.ts`: `getTestDb()` (uses `DATABASE_URL_TEST`, runs migrations once), `resetDb()` (= `seed`), `firstEvent()` returning `{event, zones, seats}` for tests.
  - Scripts: `db:generate`, `db:migrate`, `db:seed`, `test`.

- [ ] **Step 1: Write failing test** `seed.test.ts`: after `resetDb()`, 3 events exist; first event has 3 zones with prices `[650000, 450000, 250000]`; VIP has 40 seats; inserting a duplicate `booking_seats.seat_id` throws a unique-violation (`code === '23505'`); inserting a second `seat_holds` row for the same seat throws `23505`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement schema, generate migration with drizzle-kit, implement `createDb`, `seed`, helpers.
- [ ] **Step 4:** Run (`docker compose up -d postgres` first) → PASS.
- [ ] **Step 5:** Commit (split by layer) `feature(db): schema, migrations and seed`.

### Task 3: API read endpoints, errors, health

**Files:**
- Create: `src/lib/errors.ts`, `src/services/seats.ts`, `src/routes/events.ts`, `src/app.ts`, `src/index.ts`, `test/events.test.ts`

**Interfaces:**
- Produces:
  - `class ApiError extends Error { constructor(status: 400|401|404|409|410, code: string, message: string, details?: unknown) }` + `errorHandler` (maps ZodError → 400 `VALIDATION`, unknown → 500 `INTERNAL`).
  - `createApp(deps: { db: DrizzleDb; sql: postgres.Sql; adminToken: string; notifier: Notifier }): Hono` — later tasks add routes here. (Task 6 defines `Notifier`; until then pass a no-op `{ notify: async () => {}, subscribe: () => () => {} }`.)
  - `getSeatsForZone(db, zoneId): Promise<Seat[]>` — status computed: booked if in `booking_seats`, held if hold with `expires_at > now()`, else available; ordered by row_label, number.
  - Routes: `GET /health` → `{ok:true}`; `GET /events` → `EventSummary[]` ordered by `starts_at`; `GET /events/:slug` → `EventDetail` (zones by `sort_order` with `availableSeats`); `GET /events/:slug/zones/:zoneId/seats` → `Seat[]` (404 if zone not in that event).
- [ ] **Step 1: Write failing tests** with `app.request()`: list returns 3 events with `minPriceSatang === 250000`; detail VIP `totalSeats === 40` and `availableSeats` equals 40 minus seeded booked; seats endpoint returns 40 items with statuses only from `SeatStatus`; unknown slug → 404 body `{error:{code:'NOT_FOUND'}}`; zone from another event → 404.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit (split by layer) `feature(api-route): event and seat read endpoints`.

### Task 4: Holds + concurrency proof

**Files:**
- Create: `src/services/holds.ts`, `src/routes/holds.ts`, `test/holds.test.ts`, `test/holds.concurrency.test.ts`

**Interfaces:**
- Produces:
  - `createHold(db, input: CreateHoldRequest, now = new Date()): Promise<Hold>` — algorithm in spec §10 (single transaction: delete expired holds for those seats ➝ reject if any in `booking_seats` ➝ `INSERT … ON CONFLICT (seat_id) DO NOTHING RETURNING seat_id` ➝ if fewer returned, throw `ApiError(409,'SEATS_UNAVAILABLE', …, { unavailableSeatIds })` which rolls back). Validates every seat belongs to `zoneId` and `eventId` else 400 `VALIDATION`.
  - `getHold(db, holdId): Promise<Hold>` (404 if none or expired → 410 `HOLD_EXPIRED` if rows exist but expired)
  - `releaseHold(db, holdId): Promise<string[]>` (returns released seat ids; idempotent)
  - `sweepExpiredHolds(db): Promise<{eventId: string; seatIds: string[]}[]>`
  - Routes: `POST /holds` → 201 `Hold`; `GET /holds/:holdId`; `DELETE /holds/:holdId` → 204. Each mutation calls `notifier.notify({eventId, seatIds, status})`.
- [ ] **Step 1: Write failing tests** (`holds.test.ts`):
  - creates hold for 2 available VIP seats → 201, `expiresAt - serverNow === 600000` (±1 s), `totalSatang === 1300000`, seats now `held` in seats endpoint
  - holding an already-held seat → 409 `SEATS_UNAVAILABLE` with `details.unavailableSeatIds` containing it; the other requested seat stays `available` (rollback)
  - holding a seeded booked seat → 409
  - seat from GOLD with `zoneId` VIP → 400; duplicate seatIds → 400; 7 seats → 400
  - expired hold (insert with `now` 11 min ago) → seat can be held by a new request
  - `DELETE /holds/:id` → 204 and seats `available`; second DELETE → 204
  - `sweepExpiredHolds` removes only expired rows and returns their seat ids grouped by event
- [ ] **Step 2: Write failing concurrency test** (`holds.concurrency.test.ts`):
  ```ts
  it("allows exactly one hold per seat under 200 concurrent requests", async () => {
    const res = await Promise.all(Array.from({ length: 200 }, () => postHold([seatId])));
    expect(res.filter(r => r.status === 201)).toHaveLength(1);
    expect(res.filter(r => r.status === 409)).toHaveLength(199);
  });
  ```
  Pool size for this test: `max: 20` so requests truly overlap in Postgres.
- [ ] **Step 3:** Run → FAIL. **Step 4:** Implement. **Step 5:** Run both → PASS (run concurrency test 3× to check it is not flaky).
- [ ] **Step 6:** Commit (split by layer) `feature(service): seat holds with concurrency guarantee` + `feature(api-route): holds endpoints`.

### Task 5: Bookings

**Files:**
- Create: `src/services/bookings.ts`, `src/routes/bookings.ts`, `test/bookings.test.ts`

**Interfaces:**
- Produces:
  - `confirmBooking(db, input: CreateBookingRequest, now = new Date()): Promise<{ booking: Booking; created: boolean }>` — spec §10: existing booking for `hold_id` ➝ return it (`created:false`); else `SELECT … FOR UPDATE` holds, require all present and `expires_at > now` else 410 `HOLD_EXPIRED`; insert booking (code from `generateBookingCode`, retry on code collision up to 3×) + booking_seats; delete holds. Unique violation on `bookings.hold_id` (parallel double submit) ➝ re-read and return existing.
  - `getBookingByCode(db, code): Promise<Booking>` (masked PII; 404)
  - Routes: `POST /bookings` → 201 (created) / 200 (existing); `GET /bookings/:code`. Notifies `status: 'booked'`.
- [ ] **Step 1: Write failing tests:**
  - happy path → 201, code matches `/^OMG-/`, seats `booked`, holds gone, `totalSatang` correct, `paymentMethod === 'promptpay'` stored and returned
  - `paymentMethod: 'cash'` → 400 `VALIDATION`
  - same body again → 200 with same code; `bookings` count unchanged
  - 10 parallel identical submits → exactly one booking row, all responses same code
  - expired hold → 410 `HOLD_EXPIRED`
  - unknown holdId → 410 `HOLD_EXPIRED`
  - `GET /bookings/:code` → `emailMasked === "so***@example.com"`, `phoneMasked === "08*****678"`, no raw email/phone fields in JSON
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit (split by layer) `feature(service): idempotent booking` + `feature(api-route): bookings endpoint`.

### Task 6: Realtime, admin reset, API container

**Files:**
- Create: `src/realtime/notifier.ts`, `src/routes/stream.ts`, `src/routes/admin.ts`, `test/admin.test.ts`, `test/stream.test.ts`, `apps/api/Dockerfile`
- Modify: `src/index.ts` (migrate on boot, seed if `events` empty, `setInterval(sweep, 30_000)` that notifies), `docker-compose.yml` (add `api`)

**Interfaces:**
- Produces:
  - `type Notifier = { notify(e: SeatChangeEvent): Promise<void>; subscribe(eventId: string, cb: (e: SeatChangeEvent) => void): () => void }`
  - `createPgNotifier(sql): Notifier` — `NOTIFY seat_changes, '<json>'` / one shared `sql.listen('seat_changes')` fanning out in memory by `eventId`.
  - `GET /events/:slug/stream` — `text/event-stream`, event name `seat`, data `SeatChangeEvent` JSON, `: ping` comment every 15 s, headers `Cache-Control: no-cache`, `X-Accel-Buffering: no`.
  - `POST /admin/reset` — header `x-admin-token` must equal `ADMIN_TOKEN` else 401; runs `seed`; returns `{ok:true}`.
- [ ] **Step 1: Write failing tests:** reset without token → 401; with token → 200 and a previously created booking is gone; stream test: open stream for event, create a hold, receive a `seat` event with those seatIds and `status:'held'` within 2 s.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Dockerfile: multi-stage `node:24-alpine`, `pnpm deploy --filter @omega/api --prod`, `CMD node dist/index.js` (build with `tsup`), `HEALTHCHECK` on `/health`. `docker compose up api` → `curl localhost:4000/events` returns 3 events.
- [ ] **Step 6:** Commit (split by layer) `feature(api-route): realtime seat stream and demo reset` + `chore(config): api Dockerfile`.

### Task 7: Web scaffold, event list, event detail (zone map + qty)

**Files:**
- Create: `apps/web` via `create-next-app` (TS, App Router, Tailwind, ESLint, `src/`), `src/env.ts`, `src/lib/api.ts`, `src/lib/format.ts`, `src/components/{EventCard,ZoneMap,QtyPicker}.tsx`, `src/app/page.tsx`, `src/app/events/[slug]/page.tsx`, `apps/web/vitest.config.ts` (jsdom), `test/ZoneMap.test.tsx`, `test/QtyPicker.test.tsx`
- Modify: `next.config.ts` (`output: 'standalone'`, `rewrites` `/api/:path*` → `${API_URL}/:path*`, `transpilePackages: ['@omega/shared']`)

**Interfaces:**
- Consumes: shared types; API routes from Tasks 3–6.
- Produces:
  - `serverApi.get<T>(path): Promise<T>` (server components, `API_URL`, `cache: 'no-store'`); `clientApi.{get,post,del}` (browser, prefix `/api`); both throw `ApiClientError {status, code, message, details}`.
  - `formatEventDate(iso): string` in `Asia/Bangkok`, Thai locale, e.g. `"ส. 20 ธ.ค. 2026 · 19:00"`.
  - `<ZoneMap zones onSelect(zoneId)>`: stage bar on top, one block per zone colored by `zone.color`, shows name, `formatSatang(price)`, `availableSeats`; zone with 0 available is disabled.
  - `<QtyPicker value max onChange>`: 1..`min(6, availableSeats)`.
  - Event detail navigates to `/events/[slug]/zones/[zoneId]?qty=N`.
- [ ] **Step 1: Write failing component tests:** ZoneMap renders 3 zones with `฿6,500`; sold-out zone button `disabled`; clicking a zone calls `onSelect(id)`. QtyPicker cannot go below 1 or above `max`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement components + pages (mobile-first: single column at 375 px, cards full width). **Step 4:** PASS.
- [ ] **Step 5:** Manual check: `pnpm --filter @omega/web dev` with api running; at 375 px width list ➝ detail works.
- [ ] **Step 6:** Commit (split by layer) `feature(component): event card, zone map, qty picker` + `feature(page): event list and detail`.

### Task 8: Seat map + hold + realtime hook

**Files:**
- Create: `src/components/{SeatMap,SeatButton,StickyBar,Toast}.tsx`, `src/hooks/useSeatStream.ts`, `src/app/events/[slug]/zones/[zoneId]/page.tsx`, `test/SeatMap.test.tsx`, `test/useSeatStream.test.ts`

**Interfaces:**
- Produces:
  - `<SeatMap seats qty selected onToggle>`: grid grouped by `rowLabel`, row label on the left, buttons ≥ 32 px, horizontal scroll when wide, `aria-label="แถว A ที่นั่ง 5 ว่าง"`; only `available` seats toggle; cannot select more than `qty`.
  - `useSeatStream(slug, onChange: (e: SeatChangeEvent) => void, refetch: () => void)`: `EventSource('/api/events/${slug}/stream')`; on `error` closes and falls back to calling `refetch` every 5 s. On every `open` after the first (EventSource reconnected), call `refetch` once: NOTIFYs sent while the connection was down are lost (coach PR #18).
  - Page flow: initial seats from server; local selection; realtime update removes a selected seat that became held/booked + toast "ที่นั่ง A5 เพิ่งถูกจอง"; StickyBar "ยืนยัน N ที่นั่ง ฿xx,xxx" enabled when selection === qty → `clientApi.post('/holds')` → `router.push('/checkout/'+holdId)`; 409 → toast + refetch seats + drop unavailable from selection.
- [ ] **Step 1: Write failing tests:** with qty 2, clicking 3 available seats leaves 2 selected; booked seat click does nothing; legend shows ว่าง/จองแล้ว/กำลังถูกจอง/ที่เลือก. `useSeatStream`: mocked `EventSource` emitting `error` triggers `refetch` after 5 s (fake timers).
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Manual: two browser windows, hold in one, other updates within ~1 s.
- [ ] **Step 6:** Commit (split by layer) `feature(hook): seat stream` + `feature(component): seat map` + `feature(page): seat selection`.

### Task 9: Checkout countdown, mock payment, confirmation e-ticket

**Files:**
- Create: `src/components/{Countdown,TicketQr,PaymentMethodPicker,MockBanner}.tsx`, `src/lib/checkout-storage.ts`, `src/app/checkout/[holdId]/page.tsx`, `src/app/checkout/[holdId]/payment/page.tsx`, `src/app/bookings/[code]/page.tsx`, `test/Countdown.test.tsx`, `test/checkout.test.tsx`, `test/payment.test.tsx`

**Interfaces:**
- Produces:
  - `<Countdown expiresAt serverNow onExpire>`: offset = `Date.parse(serverNow) - Date.now()` at mount; shows `mm:ss` of `expiresAt - (Date.now() + offset)`; turns red under 60 s; calls `onExpire` once at 0.
  - `<TicketQr value>` renders `qrcode` to a canvas/SVG; value = absolute URL of `/bookings/[code]`.
  - `saveContact(holdId, c: ContactInfo)`, `loadContact(holdId): ContactInfo | null` in `checkout-storage.ts` (sessionStorage key `checkout:{holdId}`).
  - Checkout: summary (zone, seats `A5, A6`, total), form name/email/phone validated client-side with `ContactInfo` schema → `saveContact` → `router.push('/checkout/'+holdId+'/payment')`. Back link calls `DELETE /holds/:id` before navigating.
  - Payment (mock): `<MockBanner>` "โหมดจำลอง ไม่มีการตัดเงินจริง"; Countdown continues; recap contact (masked) + summary; `<PaymentMethodPicker value onChange>` radio cards PromptPay (sample QR) / บัตรเครดิต (disabled sample fields) / Mobile banking; button "ชำระเงิน ฿9,000 (จำลอง)" → 1,500 ms "กำลังชำระเงิน…" → `POST /bookings` with `paymentMethod` → `router.replace('/bookings/'+code)`. No contact in storage → redirect to checkout. 410 or `onExpire` on either page → "หมดเวลาจองที่นั่ง" + link back to seat map.
  - Booking page: success header, event, zone, seats, masked contact, total, payment method label (`PromptPay (จำลอง)`), `<MockBanner>`, QR, booking code large.
- [ ] **Step 1: Write failing tests:** Countdown with `serverNow` 2 min ahead of client still shows `10:00` at mount (skew handled); after advancing fake timers 600 s calls `onExpire` exactly once. Checkout form shows Thai error for phone `"123"` and does not navigate. Payment page: pay button disabled until a method is chosen; clicking it sends `POST /bookings` body containing `paymentMethod: 'promptpay'` once even on double click; with no stored contact it redirects to `/checkout/{holdId}`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit (split by layer) `feature(component): countdown, payment, e-ticket` + `feature(page): checkout, payment, booking`.

### Task 10: Web container, e2e on mobile, full CI

**Files:**
- Create: `apps/web/Dockerfile`, `apps/web/playwright.config.ts`, `apps/web/e2e/booking.spec.ts`
- Modify: `docker-compose.yml` (add `web`, `API_URL=http://api:4000` as build arg + env), `apps/web/package.json` (`"e2e": "playwright test --trace off"`). CI `e2e` job already exists and turns on when `apps/web/playwright.config.ts` exists.

**Interfaces:**
- Consumes: all routes.
- Playwright project uses device `iPhone 13`, `baseURL` `http://localhost:3000`, `--trace off` by default.
- [ ] **Step 1: Write e2e** `booking.spec.ts`: open `/`, open first event, pick GOLD, qty 2, select 2 available seats, confirm, fill form (`ทดสอบ ระบบ`, `test@example.com`, `0812345678`), next, choose PromptPay, pay (mock), expect URL `/bookings/OMG-…`, QR canvas visible, text `08*****678`. Second test: two browser contexts; context A holds seat X; context B sees seat X as not selectable within 3 s.
- [ ] **Step 2:** Dockerfile: multi-stage, `ARG API_URL`, `next build` standalone, `CMD node apps/web/server.js`.
- [ ] **Step 3:** `docker compose up --build` (postgres, api, web) then `pnpm --filter @omega/web exec playwright test --trace off` → PASS.
- [ ] **Step 4:** Push; check CI `e2e` job (compose up --wait, Playwright chromium, report artifact on failure) is green.
- [ ] **Step 5:** Commit (split by layer) `chore(config): web Dockerfile and compose` + `test(e2e): mobile booking flow`.

### Task 11: README + Railway deploy

**Files:**
- Create: `README.md`
- Modify: none in code unless deploy reveals an issue.

**Content of README (Thai, sections in this order):**
1. ภาพรวม + screenshot/GIF + link demo
2. Tech stack และเหตุผล (table from spec §6)
3. **วิธี Run Backend** (compose + manual: `pnpm i`, `docker compose up -d postgres`, `pnpm --filter @omega/api db:migrate && db:seed && dev`) + อธิบาย architecture, data model, booking logic, กันจองซ้ำ
4. **วิธี Run Frontend** (`pnpm --filter @omega/web dev`, env `API_URL`) + อธิบาย flow แต่ละหน้า, realtime, countdown
5. Run ทั้งหมดด้วย `docker compose up --build`
6. Testing (คำสั่ง + concurrency test คืออะไร)
7. Deploy (Railway)
8. Scaling to 100k (spec §16)
9. Production: polyrepo (สรุป + link `docs/production-polyrepo.md`)

- [ ] **Step 1:** Write README; verify every command in it by running it on a clean clone.
- [ ] **Step 2: Deploy (needs Prapat's Railway login):** one project; add Postgres; service `api` from repo with root Dockerfile path `apps/api/Dockerfile`, env `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `ADMIN_TOKEN`; service `web` with `apps/web/Dockerfile`, build arg + env `API_URL=http://${{api.RAILWAY_PRIVATE_DOMAIN}}:4000`; generate public domain for `web` only.
- [ ] **Step 3: Smoke on a real phone:** full booking flow; two phones realtime; `POST /admin/reset` works; SSE works through the rewrite (if buffered, switch to a Route Handler proxy at `src/app/api/events/[slug]/stream/route.ts`, per spec §8).
- [ ] **Step 4:** Commit `docs: README with run, architecture and scaling notes`.

---

## Schedule mapping (spec §17)

| Day | Tasks |
|---|---|
| Sat 12 (from 16:00) | 1, 2 |
| Sun 13 | 3, 4, 5, 6 (do SSE last) |
| Mon 14 | 7, 8, 9 · deploy a first version on Railway by evening (Task 11 step 2) |
| Tue 15 (until 12:00) | 10, 11 README + smoke on phone |
| Tue 15 | freeze 12:00, rehearse |

Prapat writes the code; this schedule is tight for one person. Cut order if late: SSE in Task 6/8 (keep polling) ➝ e2e in Task 10 ➝ payment page down to PromptPay only ➝ QR in Task 9. Never cut Tasks 4, 5 or deploy.
