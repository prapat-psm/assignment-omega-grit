# User auth: เข้าสู่ระบบเพื่อดู "ตั๋วของฉัน" — Design

วันที่: 2026-12-14 · สถานะ: **แผน (ยังไม่ build)** · Demo: อังคาร 15 ธ.ค. 2026, 19:00 (Asia/Bangkok)

## 1. Intent

ตอนนี้ดูตั๋วได้ทางเดียวคือรู้ booking code (`/bookings/[code]`) ถ้าปิดหน้าไปแล้วจำ code ไม่ได้ก็หาไม่เจอ
เป้าคือ user **ยืนยันตัวตนด้วยอีเมล** แล้วเห็นตั๋วทุกใบที่จองด้วยอีเมลนั้น (รวมใบที่จองไว้ก่อนมีระบบ login)

### ขอบเขต
| อยู่ใน scope | ไม่อยู่ใน scope (YAGNI) |
|---|---|
| Sign in ด้วย email OTP (รหัส 6 หลัก) | Password, social login, 2FA |
| หน้า `/me/tickets` รายการตั๋วของฉัน | แก้ไข/ยกเลิก booking |
| Sign out | Role / admin UI |
| ผูก booking เก่าด้วยอีเมลอัตโนมัติ | บังคับ login ก่อนจอง (guest checkout ยังเหมือนเดิม) |

## 2. ข้อจำกัดที่กำหนดทางเลือก

1. **ต้องพิสูจน์ว่าเป็นเจ้าของอีเมลจริง** เพราะ booking ผูกกับอีเมลที่พิมพ์ตอนจอง (ไม่มี verify)
   ถ้าให้สมัครด้วย password เฉย ๆ ใครก็สมัครด้วย `somchai@example.com` แล้วเห็นตั๋วของสมชายได้ ➝ ต้องมีการส่งอีเมล
2. **Railway บล็อก outbound SMTP** (port 25/465/587) บน Free/Trial/Hobby ➝ ใช้ Gmail SMTP ไม่ได้ ต้องส่งผ่าน HTTP API ([Railway docs](https://docs.railway.com/networking/outbound-networking))
3. **Resend ไม่มี domain ของตัวเอง** ส่งจาก `onboarding@resend.dev` ได้เฉพาะอีเมลเจ้าของบัญชี Resend ([Resend 403 doc](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)) ➝ ตอน demo ใช้อีเมลของ Prapat เองได้ ถ้าจะส่งหาใครก็ได้ต้อง verify domain
4. Data อยู่ที่ **api (Hono + Drizzle)** web ไม่ต่อ DB ตรง และ browser เรียก `/api/*` ผ่าน Next rewrite (same-origin, ไม่มี CORS) ➝ cookie ของ auth เป็น first-party ได้เลย
5. Railway free = 3 services (web, api, Postgres) ➝ ห้ามเพิ่ม service ใหม่ (เช่น Redis)

## 3. ทางเลือก

| | ทางเลือก | ดี | เสีย |
|---|---|---|---|
| **A ✅** | **Better Auth + Email OTP plugin** ใน api (Drizzle adapter) | ใช้ Postgres + Drizzle เดิม, มี rate limit / OTP หมดอายุ / จำกัดจำนวนครั้งที่กรอกผิดในตัว, mount กับ Hono ได้ตรง ๆ, TypeScript ครบ | เพิ่ม 4 ตาราง, ต้องตั้ง `BETTER_AUTH_SECRET`/`BETTER_AUTH_URL`, ต้องผูก email provider |
| B | Auth.js (NextAuth v5) ใน web | คนรู้จักเยอะ | Email provider ต้องมี DB adapter ➝ web ต้องต่อ DB เอง หรือแชร์ JWT ให้ api ตรวจ = 2 ที่ต้องรู้เรื่อง session |
| C | ทำ OTP เอง (ตาราง + signed cookie) | ไม่มี dependency | ต้องเขียน hash OTP, rate limit, session rotation, CSRF เอง = ความเสี่ยง security สูงสุด และตอบ Q&A ยากกว่า |
| D | Email + password | ไม่ต้องส่งอีเมล | ผิดข้อ 2.1 (ผูกตั๋วด้วยอีเมลไม่ได้อย่างปลอดภัย) |
| E | ไม่มี account: กรอก email + booking code | 0 งาน (มีอยู่แล้ว) | ไม่ใช่ "ดูตั๋วทั้งหมดของฉัน" |

**เลือก A** เพราะ session อยู่ที่ api ที่เดียว (ที่เดียวกับข้อมูล booking) และ security ส่วนยากเป็นของ library ที่ทดสอบมาแล้ว
เลือก OTP แทน magic link เพราะ user กรอกบนมือถือหน้าเดิมได้ ไม่ต้องสลับแอปอีเมลแล้วเปิดลิงก์ใน in-app browser (cookie หลุด)

## 4. Architecture

```
Browser ──/api/auth/*──▶ Next rewrite ──/auth/*──▶ Hono: auth.handler()  ──▶ Postgres (user, session, verification)
Browser ──/me/tickets──▶ Next page (server) ──GET /me/bookings + Cookie──▶ Hono: requireSession ──▶ bookings WHERE lower(email)=user.email
                                                                          sendVerificationOTP ──HTTPS──▶ Resend API
```

### 4.1 api
- `apps/api/src/auth.ts`: `betterAuth({ database: drizzleAdapter(db, { provider: 'pg' }), basePath: '/auth', baseURL: env.BETTER_AUTH_URL, trustedOrigins: [env.WEB_URL], plugins: [emailOTP({ otpLength: 6, expiresIn: 300, allowedAttempts: 3, sendVerificationOTP }), ] })`
  - `basePath: '/auth'` เพราะ rewrite ตัด `/api` ออกก่อนถึง api
  - `BETTER_AUTH_URL` = public URL ของ **web** (cookie และ origin check อิงโดเมนที่ browser เห็น) ➝ ต้องลองจริงบน Railway ว่า origin check ผ่านเมื่อมาทาง rewrite (ความเสี่ยงข้อ 8)
- `apps/api/src/lib/mailer.ts`: interface `Mailer { sendOtp(email, otp) }` 3 แบบ เลือกด้วย env `MAILER`
  - `resend` (production): `fetch('https://api.resend.com/emails')` ไม่ต้องลง SDK
  - `log`: พิมพ์ OTP ลง log (local dev)
  - `memory`: เก็บ OTP ล่าสุดใน Map (test + e2e)
- `app.ts`: `app.on(['GET','POST'], '/auth/*', (c) => auth.handler(c.req.raw))`
- `lib/require-session.ts`: Hono middleware เรียก `auth.api.getSession({ headers })` ไม่มี ➝ `401 UNAUTHORIZED` ใช้ error shape เดิมของ `lib/errors.ts`
- route ใหม่ `routes/me.ts`: `GET /me/bookings` ➝ booking ของฉัน เรียงใหม่สุดก่อน (shape เดียวกับ `GET /bookings/:code` แต่เป็น list, mask เบอร์โทรเหมือนเดิม เผื่อเป็นตั๋วของคนที่พิมพ์อีเมลผิด ดูข้อ 9)
- e2e helper: `GET /admin/test/last-otp?email=` ใช้ `ADMIN_TOKEN` เดิม และ **เปิดเฉพาะ `MAILER=memory`** (production ใช้ `resend` ➝ route ไม่ถูก mount)
- **Fail-closed ตั้งแต่ boot**: `env.ts` ปฏิเสธ `NODE_ENV=production` ที่ `MAILER` ไม่ใช่ `resend` (ตั้งผิดแล้ว api ไม่ขึ้น ดีกว่า OTP หลุดลง log หรือ route test)
  ```ts
  .superRefine((e, ctx) => {
    if (e.NODE_ENV === 'production' && e.MAILER !== 'resend')
      ctx.addIssue({ code: 'custom', path: ['MAILER'], message: 'production requires MAILER=resend' });
  })
  ```
- **จำกัดการส่ง OTP 2 ชั้นใน middleware ตัวเดียว** หน้า `POST /auth/email-otp/send-verification-otp` (rate limit ของ Better Auth นับต่อ IP อย่างเดียว ไม่กัน email bombing ไปหาเหยื่อคนเดียว) ลำดับด่านสำคัญ:
  ```ts
  // 1) IP quota ➝ 2) cooldown อีเมล ➝ 3) จอง slot ➝ 4) ส่งเมล ➝ 5) ส่งไม่สำเร็จคืน slot
  if (!ipQuota.allow(ip)) return rateLimited(c); // 5 ฉบับ/ชั่วโมง ต่อ IP (กัน quota Resend)
  const key = email.trim().toLowerCase();
  if (now - (lastSent.get(key) ?? 0) < 60_000) return rateLimited(c); // 429 ไม่ต่อเวลา
  lastSent.set(key, now); // จอง slot ก่อน await กันคำขอพร้อมกันส่งเมลซ้ำ
  let sent = false;
  try {
    await next();
    sent = c.res.ok;
  } finally {
    if (!sent) lastSent.delete(key); // Resend ล้มหรือ throw ➝ ขอใหม่ได้ทันที
  }
  ```
  - `429` ใช้กฎเดียวกันทุกอีเมล จึงไม่บอกว่าอีเมลไหนมีจริง และ **ไม่ต่อเวลา** (ยิงทุก 59 วินาทีก็ล็อกเหยื่อไม่ได้)
  - ไม่ใช้โควตารายชั่วโมงต่ออีเมล เพราะคนร้ายจะล็อกเหยื่อได้ทั้งชั่วโมง แบบนี้เหยื่อรอแค่ 60 วินาที (trade-off ที่ยอมรับ)
  - เช็ก IP (นับทุกคำขอ) ก่อนจอง slot ใน Map ➝ 1 IP ทำให้ Map เพิ่มได้ไม่เกิน 5 key/ชั่วโมง ทำให้ Map เต็มทั้งระบบไม่ได้; ยังลบ entry เกิน 60 วินาทีทุกคำขอ และจำกัด 10,000 key เป็นด่านสุดท้าย
  - **IP ของ client**: api ได้คำขอจาก web (Next rewrite ผ่าน private network) จึงต้องอ่านจาก `x-forwarded-for` แต่ **นับจากท้าย** ไม่ใช่ตัวแรก เพราะ proxy ต่อท้าย IP จริงหลังค่าที่ client ส่งมาเอง (ตัวแรกปลอมได้):
    ```ts
    const TRUSTED_PROXIES = 1; // ตั้งตามจำนวน hop ที่ spike เห็นจริงบน Railway
    const hops = (c.req.header('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const ip = hops.at(-TRUSTED_PROXIES); // undefined ➝ ดูด้านล่าง
    ```
    **ที่มาเดียวของ IP**: `advanced.ipAddress.ipAddressHeaders` ของ Better Auth แค่เลือกชื่อ header ไม่นับ hop จากท้าย ถ้าให้มันอ่าน `x-forwarded-for` เอง จะนับคนละ IP กับเรา ➝ ตอน mount ให้สร้าง `Request` ใหม่ที่เขียน `x-client-ip` = ค่าที่เราคำนวณ (ทับค่าที่ client ส่งมา) แล้วตั้ง `ipAddressHeaders: ['x-client-ip']` ทั้ง middleware และ Better Auth จึงใช้ค่าเดียวกัน
    **เงื่อนไขก่อน build: api ต้องไม่มี public domain บน Railway** (เข้าได้จาก private network ของ web เท่านั้น ตอนนี้ยังเป็นงานค้างของ Prapat) header จึงเชื่อได้ ต้องลองใน spike ว่า Railway + Next ส่งมากี่ hop
    ถ้าไม่ได้ IP (`hops.length < TRUSTED_PROXIES`): log error ดัง ๆ แล้วใช้ key `direct:<socket remoteAddress>` แทน (ไม่ข้าม IP quota) คนร้ายที่ยิงตรงเข้า api (ถ้าเผลอเปิด public) จึงยังโดนนับตาม IP จริงของตัวเอง ส่วนกรณี config พลาดบน private network คำขอทั้งหมดจะได้ IP ของ web เป็น key เดียวกัน ยอมให้ login ช้าลงดีกว่าเปิดช่องให้ถล่ม quota Resend และ log error จะบอกให้แก้
  - Map ใน memory: restart แล้ว cooldown หายเงียบ ๆ (fail-open ได้ไม่เกิน 60 วินาที ยอมรับได้); ถ้า scale เป็น 2 instance ขึ้นไป ย้ายไปตาราง Postgres ที่มี `expires_at` (นอก scope)

### 4.2 Schema (Drizzle migration ใหม่)
- 4 ตารางของ Better Auth: `user`, `session`, `account`, `verification` (generate ด้วย `@better-auth/cli generate` แล้วย้ายเข้า `db/schema.ts`)
- `bookings`: **ไม่เพิ่ม `user_id`** ผูกด้วยอีเมลตอน query แทน ➝ booking เก่าทั้งหมดผูกเองโดยไม่ต้อง backfill
  - เพิ่ม index `bookings_email_lower_idx on (lower(email))` ให้ query เร็ว
  - เหตุผล: อีเมลที่ verify ด้วย OTP แล้ว = เจ้าของ booking ทุกใบที่ใช้อีเมลนั้น ถ้าวันหลังเปลี่ยนอีเมลได้ค่อยเพิ่ม `user_id` (แผน scale)
- seed: ไม่ต้องสร้าง user (สร้างตอน sign in ครั้งแรก) และ admin reset **ไม่ลบ** `user`/`session` (ไม่ใช่ข้อมูลการจอง; หลัง reset `/me/bookings` แค่คืน list ว่าง)

### 4.3 web (Next 16)
- `lib/auth-client.ts`: `createAuthClient({ baseURL: '/api/auth', plugins: [emailOTPClient()] })`
- หน้า `/sign-in`: 2 step ใน component เดียว
  1. กรอกอีเมล ➝ `authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' })`
  2. กรอกรหัส 6 หลัก ➝ `authClient.signIn.emailOtp({ email, otp })` ➝ ไป `safeNext(next)`
  - กัน open redirect: รับเฉพาะ path ภายใน
    ```ts
    // ให้ URL parser ตัดสิน: browser ตัด tab/newline ทิ้ง ทำให้ `/\t/evil.com` กลายเป็น `//evil.com`
    export const safeNext = (n?: string, origin = 'http://x') => {
      if (!n?.startsWith('/')) return '/me/tickets';
      const u = new URL(n, origin);
      return u.origin === origin ? u.pathname + u.search : '/me/tickets';
    };
    ```
  - form ใช้ react-hook-form + zod (ตรงกับ bullet "RHF + zod" ที่ทำแยก) schema อยู่ใน `@omega/shared`
- หน้า `/me/tickets` (server component): อ่าน `cookies()` ส่งต่อเป็น header `Cookie` ไป `GET /me/bookings` ผ่าน `serverApi`
  - 401 ➝ `redirect('/sign-in?next=/me/tickets')`
  - ห่อด้วย `<Suspense>` + `loading.tsx` skeleton (Cache Components: `cookies()` ทำให้ dynamic)
  - list ว่าง ➝ empty state "ยังไม่มีตั๋วที่จองด้วยอีเมลนี้"
- `proxy.ts` (ชื่อใหม่ของ middleware ใน Next 16): optimistic redirect เมื่อไม่มี session cookie เท่านั้น การตรวจจริงอยู่ที่ api
- Header: ปุ่ม "ตั๋วของฉัน" / "ออกจากระบบ"
- หน้า booking สำเร็จ (screen 5): ลิงก์ "ดูตั๋วทั้งหมดของฉัน"

### 4.4 Env ใหม่
| ตัวแปร | service | ค่า |
|---|---|---|
| `BETTER_AUTH_SECRET` | api | `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | api | `https://omegaweb-production.up.railway.app` |
| `WEB_URL` | api | เท่ากับข้างบน (trustedOrigins) |
| `MAILER` | api | `resend` / `log` / `memory` |
| `RESEND_API_KEY` | api | จาก Resend (บังคับเมื่อ `MAILER=resend`) |
| `MAIL_FROM` | api | `Omega Tickets <onboarding@resend.dev>` |

อัปเดต `env.ts` schema, `.env.example`, README env table และ test `.env.example` ที่มีอยู่แล้ว

## 5. Security checklist
- OTP หมดอายุ 5 นาที, กรอกผิดได้ 3 ครั้ง, Better Auth rate limit (memory store พอ เพราะ api มี 1 instance)
- คำตอบของ "ส่ง OTP" เหมือนกันทุกอีเมล (ไม่บอกว่าอีเมลนี้มี booking ไหม)
- Session cookie: `httpOnly`, `secure`, `sameSite=lax` (ค่าเริ่มต้นของ Better Auth)
- เทียบอีเมลแบบ `lower()` ทั้งสองฝั่ง
- `/me/bookings` คืนเฉพาะอีเมลของ session ไม่รับ email จาก query/body
- route test OTP ไม่มีใน production (mount ตาม `MAILER`) และ api ไม่ boot ถ้า production ตั้ง `MAILER` อื่น (fail-closed)
- ส่ง OTP ได้ 1 ฉบับ/60 วินาที ต่ออีเมล และ 5 ฉบับ/ชั่วโมง ต่อ IP (กัน email bombing + quota Resend โดยไม่ล็อกเหยื่อนาน)
- `?next=` รับเฉพาะ path ภายใน (`safeNext`) กัน open redirect

## 6. Testing (TDD ตาม test matrix)

### api (vitest + Postgres จริง แบบเดียวกับ test เดิม, `MAILER=memory`)
| เคส | คาดหวัง |
|---|---|
| `GET /me/bookings` ไม่มี cookie | 401 |
| cookie ปลอม / session หมดอายุ | 401 |
| sign in ด้วย OTP ถูก ➝ `GET /me/bookings` | 200 เห็น booking ของอีเมลนี้ทุกใบ |
| booking ของอีเมลอื่น | ไม่ติดมา |
| จองด้วย `Somchai@Example.com` login ด้วย `somchai@example.com` | เห็น (case-insensitive) |
| OTP ผิด | status + error code ที่ Better Auth คืนจริง (ล็อกค่าตอน build เช่น `INVALID_OTP`) และนับครั้ง |
| OTP ผิดครบ 3 ครั้ง | ใช้รหัสเดิมไม่ได้แม้ถูก |
| OTP หมดอายุ (fake timers) | ใช้ไม่ได้ |
| sign out แล้วเรียกซ้ำ | 401 |
| `/admin/test/last-otp` เมื่อ `MAILER=resend` | 404 |
| parse env `NODE_ENV=production MAILER=memory` (และ `log`) | throw |
| ขอ OTP อีเมลเดิม 2 ครั้งใน 60 วินาที | ครั้งที่ 2 ได้ 429; ผ่านไป 61 วินาที (fake timers) ส่งได้ |
| `A@x.io ` แล้วตามด้วย `a@x.io` ใน 60 วินาที | 429 (normalize แล้วเป็น key เดียวกัน) |
| IP เดียวขอ OTP ครั้งที่ 6 ใน 1 ชั่วโมง (อีเมลต่างกัน) | 429 |
| 2 IP ต่างกัน (`x-forwarded-for`) ขอคนละ 5 ครั้ง | นับแยกกัน ไม่โดน 429 |
| IP จริงเดียวกัน แต่ใส่ `x-forwarded-for: <ปลอม>` ต่างกัน 6 ครั้ง | ครั้งที่ 6 ได้ 429 (นับจากท้าย) |
| โดน 429 จาก cooldown แล้วรอครบ 60 วินาทีนับจากครั้งที่ส่งสำเร็จ | ส่งได้ (429 ไม่ต่อเวลา) |
| Resend ตอบ error หรือ mailer throw | คืน slot ขอใหม่ได้ทันที |
| 2 คำขออีเมลเดียวกันพร้อมกัน (`Promise.all`) | ส่งเมล 1 ฉบับ อีกคำขอได้ 429 |
| `x-forwarded-for` มี hop น้อยกว่า `TRUSTED_PROXIES` | key = `direct:<remoteAddress>` + log error |
| ยิงตรงเข้า api ไม่มี header 6 ครั้ง (อีเมลต่างกัน) | ครั้งที่ 6 ได้ 429 |
| client ส่ง `x-client-ip` / `x-forwarded-for` ปลอม | ทั้ง middleware และ Better Auth เห็น IP เดียวกัน (ค่าที่เราเขียนทับ) |
| entry เก่ากว่า 60 วินาที | ถูกลบออกจาก Map (ขนาด Map ลดลง) |
| อีเมลอื่นตอนอีเมลแรกโดน limit | ยังส่งได้ |
| mailer `resend`: เรียก API ด้วย body ถูก, Resend ตอบ 4xx ➝ error ไม่หลุด OTP ลง log | unit (mock fetch) |

### web (vitest + Testing Library)
- `safeNext`: `//evil.com`, `https://evil.com`, `/\evil.com`, `/\t/evil.com`, `/\n/evil.com`, ค่าว่าง ➝ `/me/tickets`; `/%2F/evil.com` ➝ อยู่ใน origin เดิม; `/bookings/ABC?x=1` ➝ คงเดิม
- SignInForm: validate อีเมล/OTP ด้วย zod แสดง error ใต้ช่อง, step เปลี่ยนเมื่อส่ง OTP สำเร็จ, แสดง error เมื่อรหัสผิด
- MyTickets: list, empty state, ลิงก์ไปแต่ละ `/bookings/[code]`

### e2e (Playwright, WebKit ใน CI)
1. จองตั๋วด้วย `somchai@example.com` ➝ ไป `/sign-in` ➝ ขอ OTP ➝ อ่านจาก `/admin/test/last-otp` ➝ กรอก ➝ เห็นตั๋วใบนั้นใน `/me/tickets`
2. เข้า `/me/tickets` ตอนยังไม่ login ➝ ถูกพาไป `/sign-in?next=/me/tickets`

### Postman (ตาม CLAUDE.md)
1 request ต่อเคส: send OTP 200, sign in 200, OTP ผิด, `/me/bookings` 200 / 401, sign out, พร้อม example response จาก API จริง

## 7. แผนงานและเวลา (ประมาณ)

| # | งาน | เวลา |
|---|---|---|
| 1 | schema + migration + index | 1 ชม. |
| 2 | mailer (resend/log/memory) + test | 1 ชม. |
| 3 | Better Auth mount + `requireSession` + `GET /me/bookings` + test matrix | 2-3 ชม. |
| 4 | web: auth client, `/sign-in`, `/me/tickets`, header, skeleton | 3 ชม. |
| 5 | e2e + Postman + env/README | 2 ชม. |
| 6 | ตั้ง env บน Railway + สมัคร Resend + smoke test | 1 ชม. |
| | **รวม** | **~1-1.5 วัน** แยกเป็น 2 PR (api / web) |

### เทียบกับ demo (อังคาร 19:00)
- เหลือเวลาไม่ถึง 1.5 วัน และยังมีงานอื่นในรอบเดียวกัน (บัคปุ่ม "กำลังล็อคที่นั่ง", กัน back หน้าชำระเงิน, skeleton, RHF + zod) ซึ่งกระทบ flow หลักที่จะ demo ตรง ๆ
- **แนะนำ: ทำงาน flow หลักให้เสร็จก่อน แล้วค่อย build auth ถ้าเหลือเวลาถึงเช้าวันอังคาร** ถ้าไม่ทัน ใช้ spec นี้ตอบ Q&A ว่า "next step คืออะไร และทำไมเลือกแบบนี้"
- ถ้า build ก่อน demo: merge เข้า develop ➝ ทดสอบบน UAT ก่อน release ขึ้น main เพราะ migration แตะ DB production

## 8. ความเสี่ยง / ต้องลองก่อน
| ความเสี่ยง | วิธีลด |
|---|---|
| Origin / cookie ของ Better Auth ทำงานผิดเมื่อผ่าน Next rewrite | spike 30 นาทีแรก: sign in บน local ผ่าน `/api/auth` ก่อนเขียนส่วนอื่น และ log `x-forwarded-for` ทั้งสายที่ api เห็นบน Railway เพื่อตั้ง `TRUSTED_PROXIES` |
| Resend ส่งได้แค่อีเมลเจ้าของบัญชี | demo ด้วยอีเมลของ Prapat, หรือ verify domain (ฟรี 1 domain) |
| api sleep บน Railway free ทำให้คำขอ OTP แรกช้า | เปิดหน้าเว็บก่อน demo (เหมือนเดิม) |
| Demo reset ลบ booking ทั้งหมดแต่ session ยังอยู่ | ตั้งใจไว้ (ข้อ 4.2): `/me/bookings` คืน list ว่าง |

## 9. ความเสี่ยงที่ยอมรับ: อีเมลพิมพ์ผิด

ถ้าคนจองพิมพ์อีเมลผิดแล้วบังเอิญเป็นอีเมลของคนอื่นที่ login อยู่ คนนั้นจะเห็นตั๋ว (ชื่อ เบอร์ ที่นั่ง) ใน `/me/tickets`
ปัญหานี้มีอยู่แล้วในโลกจริง (อีเมลยืนยันการจองก็ไปถึงคนเดียวกัน) จึง **ยอมรับในรอบนี้** และลดผลกระทบด้วย:

- `/me/bookings` mask เบอร์โทรเหมือน `GET /bookings/:code`
- ทางแก้ถาวร (นอก scope): verify อีเมลตอนจอง หรือให้ user ที่ login อยู่จองด้วย `user_id` ของตัวเอง แลกกับ checkout ที่ช้าลง 1 step

## 10. คำถามที่ยังเปิด
- มี domain ของตัวเองไหม (ถ้ามี ส่ง OTP ถึงทุกคนได้)
- ต้องการให้ guest checkout เติมอีเมลให้อัตโนมัติเมื่อ login อยู่ไหม (เล็ก แต่นอก scope รอบนี้)
