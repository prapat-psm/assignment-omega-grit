# Coach lessons (Q&A prep)

บันทึกสิ่งที่ AI coach สอนในแต่ละ PR และเราตัดสินใจทำอะไรกับมัน (skill `review-feedback` ข้อ 4) ใช้ซ้อมตอบ Q&A ใน demo

| PR | บทเรียน / คำถาม | ตัดสินใจ | ไปอยู่ที่ไหน |
|---|---|---|---|
| #5 version | `package.json` กับ git tag เป็นความจริง 2 ที่ ถ้าให้คนจำ sync จะหลุด | apply now: `package.json` เป็นต้นทางเดียว CI ติด tag เอง + `version-bumped` กันลืม bump | `docs/conventions/versioning.md`, `tag-release.yml` |
| #5 version | version พร้อมกันทั้ง monorepo หรือแยก? | answer: fixed mode เพราะ api + web deploy คู่กัน, `shared` เป็น private ไม่ publish; แยกเมื่อมี package ที่ publish ให้คนอื่นใช้ | `versioning.md` ข้อ 1 |
| #6 db | ให้ DB เป็นด่านสุดท้ายของ invariant (UNIQUE / PK / FK / CHECK) เพราะโค้ด race ได้ | apply now: PK/UNIQUE กันซ้ำ + composite FK กันข้ามงาน 3 ชุด + test ลบ constraint แล้วต้อง fail | `apps/api/src/db/schema.ts`, `seed.test.ts` |
| #6 db | ของอันตราย (TRUNCATE) ต้อง fail-closed ไม่ใช่ "ต้องจำตั้งค่าเพื่อความปลอดภัย" | apply now: `db:seed` รันได้แค่ DB local เว้นแต่ `ALLOW_SEED=true`, test ไม่ยอม reset DB ที่ชื่อไม่ลงท้าย `_test` | `seed.ts`, `test/helpers.ts` |
| #6 db | DB กัน "hold ที่นั่งที่จองแล้ว" ไม่ได้ (คนละตาราง) / hold หมดอายุค้างใน PK | apply later: holds service เช็ก `booking_seats` + ลบ hold หมดอายุ ใน transaction เดียวกับ insert hold | Task 4 |
| #6 db | ตาราง `holds` กลาง vs แถวต่อที่นั่ง? / รวมเป็น `seat_status` ตารางเดียว? | answer: ตอนนี้เก็บแถวต่อที่นั่ง เพราะ PK `seat_id` กันซ้ำได้ฟรีและ query ง่าย; ตารางกลางช่วยเรื่อง TTL ต่อ hold แต่ต้อง join + lock เพิ่ม ยังไม่คุ้มสำหรับ scope นี้ | - |
| #8 release | PII masking ต้อง fail-safe และ test ที่ boundary (ยาว 1, 2, 3) | apply now: `a@x.io ➝ ***@x.io` | PR #9 |
| #8 release | release workflow ต้อง idempotent ต่อ step ที่พังกลางทาง | apply now: เช็ก Release ก่อน แล้วค่อย tag | PR #10 |
| #8 release | coverage threshold ควรตามหลังของจริง ไม่ตั้งต่ำไว้ (ได้ 100% แต่ตั้ง 80%) | apply later: ยก threshold หลัง API/web มี test ครบ (Task 6 / 10) | Task 6, 10 |
| #8 release | booking code 6 ตัว ชนกันตอน insert จะ retry กี่ครั้ง? | apply later: retry 3 ครั้งเมื่อเจอ `23505` บน `bookings.code` แล้วคืน `INTERNAL`; 30^6 ≈ 729 ล้าน โอกาสชนต่ำมาก ไม่ต้องยาวขึ้น | Task 5 |
| #10 ci | ถ้า tag มีแล้วแต่ชี้ commit เก่า? | answer: `version-bumped` บังคับ bump ทุก release จึงไม่ควรเกิด; ถ้าเกิดให้ถือว่าลืม bump แล้วแก้ด้วย release ใหม่ | `versioning.md` |
| #12 db | ถ้าลบวิธีจ่ายออกจาก `PaymentMethod` แต่ DB มี booking เก่าใช้ค่านั้น? | answer: migration เปลี่ยน CHECK จะ fail (แถวเก่าผิดกฎใหม่) ให้ทำ 2 ขั้น: ปิดการรับค่าใหม่ที่ API ก่อน แล้วค่อยย้าย/ยอมรับค่าเก่า (เช่น `NOT VALID` constraint หรือ map เป็นค่าใหม่) ก่อนเปลี่ยน CHECK | - |
| #12 db | test ต้องพิสูจน์ที่ปลายทาง (DB จริง) ไม่ใช่แค่ type | มีอยู่แล้ว: `payment_method check` insert `'cash'` ได้ `23514`; เพิ่ม guard ให้ `sql.raw` ใช้ได้แค่ identifier | `schema.ts` |
| #17 bookings | idempotency ต้องมีหลายชั้น: เช็กก่อน (app) + lock (ลดการชน) + UNIQUE (รับประกันเมื่อพลาด) | มีอยู่แล้ว: เช็ก booking ของ `hold_id` ➝ lock seats เรียง id ➝ UNIQUE `bookings.hold_id` แล้วอ่านผู้ชนะ + test 10 request พร้อมกัน | `services/bookings.ts`, `bookings.test.ts` |
| #17 bookings | test ที่ coach เสนอ (ลบ hold บางแถวเอง) ทำให้เห็นว่า guard `held < pending` ไม่เคยทำงาน | apply now: ลบ guard ที่ตายแล้ว เขียนเหตุผลว่า hold เสียที่นั่งไปได้ก็ต่อเมื่อหมดอายุแล้วเท่านั้น และเทสต์เคสจริง (hold หมดอายุโดนคนอื่นแย่งไป 1 ที่ ➝ 410) | `services/bookings.ts`, `bookings.test.ts` |
| #17 bookings | ส่ง `holdId` เดิมแต่ข้อมูลลูกค้าต่างกัน ควรคืน booking เดิม หรือ error แบบ Stripe? | answer: คืน booking เดิม (200) เพราะ `holdId` เป็น UUID ที่มีแค่ browser ของคนที่ hold รู้ การส่งซ้ำแทบทั้งหมดคือ retry/กดซ้ำ ถ้าตอบ error คนที่จ่ายแล้วจะเห็นว่าพังทั้งที่จองสำเร็จ; Stripe ต้องเข้มเพราะ key ส่งมาจากใครก็ได้และ body คือคำสั่งจ่ายเงิน ถ้าวันหนึ่งยอมให้แก้ข้อมูลผู้จอง ค่อยแยกเป็น endpoint แก้ไขต่างหาก | Postman `POST /bookings ส่งซ้ำ` |
