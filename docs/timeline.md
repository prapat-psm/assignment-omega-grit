# Timeline: ลำดับการทำงาน

ทำจริง ศ. 11 - อ. 15 ธ.ค. 2026 (เวลาไทย, เวลา merge จาก GitHub) · เหตุผลของแต่ละการตัดสินใจดู [decisions.md](decisions.md)

## วิธีทำงาน (process)

```
โจทย์ ➝ research ระบบจริงในไทย ➝ design spec ➝ plan 11 tasks ➝ ทีละ task:
  branch จาก develop ➝ TDD (test ก่อน) ➝ verify (lint/typecheck/test/coverage) ➝ self review
  ➝ PR ภาษาไทย ➝ CI + AI coach ➝ แก้ตาม review ➝ Prapat review + merge เข้า develop
➝ release PR develop ➝ main ➝ CI tag vX.Y.Z ➝ Railway deploy ➝ smoke test ➝ แก้ bug ➝ release ใหม่
```

- **AI ช่วยเขียนโค้ด, คนตัดสินใจ:** Claude เขียนโค้ดทีละ task ตาม brief ที่มี test matrix ครบ, Prapat เลือก design, review และ merge ทุก PR
- **เอกสารก่อนโค้ด:** spec `docs/superpowers/specs/2026-12-11-concert-booking-design.md` และ plan `docs/superpowers/plans/2026-12-11-concert-booking.md`
- **กติกาก่อนโค้ด:** commit/PR/branch/version ตั้งไว้ใน `docs/conventions/` ตั้งแต่ PR แรก

## ภาพรวม

| วัน | สิ่งที่เสร็จ | PR |
|---|---|---|
| ศ. 11 | research ➝ design spec ➝ plan 11 tasks | - |
| ส. 12 | กติกา repo + CI, Task 1-2 (monorepo, DB), release v0.1.0 | #1-#12, #14 |
| อา. 13 | Task 3-9 (API ครบ, เว็บครบ) | #13, #15-#23 |
| จ. 14 | Task 10-11 (e2e, README) ตีหนึ่ง ➝ deploy Railway (v0.2.0) ➝ แก้ bug หลัง deploy (v0.3.0) | #24-#36 |
| อ. 15 | layout 1440px + skeleton ไม่ขยับ (#39) ➝ release v0.3.1 ➝ release v1.0.0 ➝ ซ้อม demo ➝ 19:00 demo | #39-#42 |

## Task 0: กติกา repo (ก่อนเขียนโค้ด)

| PR | ทำอะไร |
|---|---|
| #1 | กฎ commit แยก layer, PR title มี type, CI, AI coach review |
| #4, #11 | skill ตรวจ PR + pre-flight review ก่อน commit |
| #5, #10 | version เดียวทั้ง monorepo, CI ติด tag + Release เอง (รันซ้ำได้) |
| #16 | SonarQube บน CI + `pnpm sonar` ในเครื่อง |
| #20 | coach ตรวจ commit และ PR title จากไฟล์กติกา |

## 11 tasks

| # | Task | PR | ผลลัพธ์ / หลักฐาน |
|---|---|---|---|
| 1 | Scaffold monorepo + `shared` | #3, #9 | Zod schema, `formatSatang`, mask อีเมล/เบอร์ (fix boundary 1 ตัวอักษรใน #9) |
| 2 | DB schema, migration, seed | #6, #12 | PK/UNIQUE/CHECK/composite FK + test ว่าลบ constraint แล้วต้อง fail, seed ใช้ได้แค่ DB local |
| 3 | API งาน + ที่นั่ง | #13 | `/events`, `/events/:slug`, `/seats`, error shape เดียว, `/health` |
| 4 | Hold ที่นั่ง + concurrency | #15 | **200 request พร้อมกัน ➝ 201 × 1, 409 × 199** |
| 5 | ยืนยันการจอง | #17 | idempotent (10 request ➝ 1 booking), `410` เมื่อ hold หมดอายุ |
| 6 | Realtime + reset + API container | #18 | `LISTEN/NOTIFY` ➝ SSE, `/admin/reset` ต้องมี token |
| 7 | Design system + หน้างาน + เลือกโซน | #14, #19 | design tokens, ปุ่ม/input กลาง, ผังโซน, เลือกจำนวน 1-6 |
| 8 | ผังที่นั่ง realtime | #21, #22 | เลือกเกิน N ไม่ได้, toast เมื่อที่นั่งถูกแย่ง, polling fallback |
| 9 | Checkout, จ่ายเงินจำลอง, e-ticket | #23 | countdown ชดเชยนาฬิกา, กันกดจ่ายซ้ำ, QR |
| 10 | Docker compose + e2e มือถือ + CI | #24 | Playwright WebKit iPhone 13: flow เต็ม, 2 เครื่องเห็น realtime, api ล่มแล้วลองใหม่ |
| 11 | README + Railway config | #25 | README 9 หัวข้อ, `railway.json` ของ api และ web |

## Deploy และหลัง deploy (14 ธ.ค.)

| เวลา | เหตุการณ์ | PR |
|---|---|---|
| 02:01 | release **v0.2.0** ขึ้น `main` ➝ deploy Railway ครั้งแรก | #26, #27 |
| 09:17-09:56 | เจอปัญหา env บน Railway (`API_URL` ว่าง, `PORT` 8080) ➝ เขียน env table + troubleshooting + test `.env.example` | #28, #29 |
| 10:07 | smoke test บน production ผ่าน: flow เต็ม, SSE realtime ~243 ms, 404, reset ไม่มี token ได้ 401 | - |
| สาย | แผน login ด้วยอีเมล (ทำเป็นเอกสาร ยังไม่สร้าง) | #31 (ปิดไว้ก่อน) |
| 12:24 | **hotfix:** ปุ่มล็อกที่นั่งค้าง + back หลังจ่ายเงิน (ต้นเหตุ `cacheComponents`) | #33 |
| 12:31 | ฟอร์ม checkout ใช้ react-hook-form + Zod | #32 |
| 12:35 | skeleton loading ทุกหน้า กัน layout shift (CLS 0) | #34 |
| 12:38 | Node 22.9+ ใน README และ engines | #30 |
| 12:55 | release **v0.3.0** ขึ้น `main` | #35, #36 |
| 22:47 | decisions log + timeline และคู่มือรันในเครื่องทีละขั้น | #37, #38 |

## ก่อน demo (15 ธ.ค.)

| เวลา | เหตุการณ์ | PR |
|---|---|---|
| 12:24 | cover/footer เต็มจอ, desktop 1440px, skeleton ตรงหน้าจริงทุกหน้า (route group, shift ≤ 1px), STAGE ชัดขึ้น, `/dev/ui` ครบทุก component | #39 |
| 12:40 | release **v0.3.1** ขึ้น `main` | #40, #41 |
| 17:14 | bump **v1.0.0**: flow ครบ พร้อม demo (`versioning.md`) ไม่มีงานแก้เพิ่มแล้ว | #42 |

## หลักฐานที่มี

- **Concurrency test:** `apps/api/test/holds.concurrency.test.ts`
- **E2E:** `apps/web/e2e/` (`booking`, `realtime`, `outage`, `back-navigation`) + วิดีโอใน artifact `playwright-report` ของ CI
- **API:** Postman `docs/api/omega-concert.postman_collection.json` (success + ทุก error)
- **บทเรียนจาก review:** [coach-lessons.md](coach-lessons.md)
- **Live:** https://omegaweb-production.up.railway.app
