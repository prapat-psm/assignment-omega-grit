# รัน project ในเครื่อง (Local setup)

ทำตามลำดับจากบนลงล่าง ทุกคำสั่งรันที่ root ของ repo

มี 2 แบบ เลือกตามงาน

| แบบ | ใช้เมื่อ | Postgres | api + web |
|---|---|---|---|
| **A. Dev** (แนะนำ) | เขียนโค้ด, hot reload, รัน test | Docker | `pnpm dev` บนเครื่อง |
| **B. Docker ทั้งระบบ** | ลองแบบ production, รัน e2e, demo สำรอง | Docker | Docker |

## 0. สิ่งที่ต้องมี

| เครื่องมือ | เวอร์ชัน | เช็ก |
|---|---|---|
| Node.js | 22.9 ขึ้นไป (Dockerfile ใช้ 24) | `node -v` |
| pnpm | 10 (เปิดผ่าน corepack) | `corepack enable && pnpm -v` |
| Docker Desktop | มี `docker compose` v2 | `docker compose version` |
| Git | อะไรก็ได้ | `git --version` |

> ทำไมต้อง Node 22.9+: script ของ api ใช้ `--env-file-if-exists` ซึ่งมีตั้งแต่ Node 22.9

## 1. Clone และติดตั้ง dependency

```bash
git clone https://github.com/prapat-psm/assignment-omega-grit.git
cd assignment-omega-grit
git checkout develop
pnpm install
```

## 2. สร้างไฟล์ `.env`

ใช้ `.env` ไฟล์เดียวที่ root ทั้ง api, web, playwright และ docker compose อ่านไฟล์นี้

```bash
cp .env.example .env
```

แก้แค่ `ADMIN_TOKEN` ให้ยาวอย่างน้อย 16 ตัว ที่เหลือใช้ค่าเดิมได้เลย

```bash
# สร้างค่าสุ่ม (หรือพิมพ์เองก็ได้ ขอแค่ ≥16 ตัว)
openssl rand -hex 24
```

| ตัวแปร | ค่าในเครื่อง | ความหมาย |
|---|---|---|
| `DATABASE_URL` | `postgres://booking:booking@localhost:5432/booking` | DB หลักที่ api ใช้ (Postgres ใน Docker เปิด port 5432 ให้ localhost) |
| `ADMIN_TOKEN` | ค่าอะไรก็ได้ ≥16 ตัว | กุญแจของ `POST /admin/reset` (ล้างข้อมูล) e2e ก็ใช้ค่านี้ ถ้าไม่ใส่ api จะไม่ start |
| `PORT` | `4000` | port ของ api |
| `API_URL` | `http://localhost:4000` | web ใช้เรียก api ทั้งจาก Server Components และ `/api/*` rewrite (ถูกฝังตอน build) |
| `DATABASE_URL_TEST` | `…/booking_test` | DB แยกสำหรับ `pnpm test` เพราะ test ล้างข้อมูลทุกรอบ |

ตัวแปรอื่นใน `.env.example` (`ALLOW_SEED`, `E2E_*`) ไม่ต้องใส่ตอนรันในเครื่อง

> ตารางนี้สรุปแค่ค่าที่ใช้ในเครื่อง ความจริงที่เดียวคือ [`.env.example`](../.env.example) (มีคอมเมนต์ทุกตัว) ถ้าเพิ่มหรือแก้ตัวแปร ให้แก้ที่ `.env.example` ก่อน แล้วค่อยอัปเดตตารางนี้

> Postgres ใน Docker ตั้ง `trust` auth และเปิดแค่ `127.0.0.1` จึงไม่ต้องตั้งรหัสผ่าน

## 3. เปิด Postgres ด้วย Docker

```bash
docker compose up -d --wait postgres
docker compose ps        # postgres ต้องขึ้น (healthy)
```

ครั้งแรกจะสร้าง 2 DB ให้: `booking` (ใช้งาน) และ `booking_test` (ใช้ test) จาก `docker/postgres-init.sql`

## 4. สร้างตารางและใส่ข้อมูลตัวอย่าง

```bash
pnpm --filter @omega/api db:migrate   # ➝ migrations applied
pnpm --filter @omega/api db:seed      # ➝ seeded 3 events
```

> `db:seed` ล้างทุกตารางก่อนใส่ข้อมูลใหม่ ใช้ได้กับ DB ในเครื่องเท่านั้น

## 5. รัน api และ web (แบบ A: Dev)

เปิด 2 terminal

```bash
# terminal 1
pnpm --filter @omega/api dev    # http://localhost:4000 (tsx watch แก้โค้ดแล้ว restart เอง)

# terminal 2
pnpm --filter @omega/web dev    # http://localhost:3000
```

เช็กว่าใช้ได้

```bash
curl localhost:4000/health          # {"status":"ok","version":"..."}
curl localhost:3000/api/events      # ผ่าน web ➝ api ต้องได้รายการงาน 3 งาน
```

แล้วเปิด http://localhost:3000 (ลองบนมือถือ: DevTools ➝ Toggle device toolbar)

## 6. (ทางเลือก) แบบ B: รันทั้งระบบใน Docker

หยุด `pnpm dev` ทั้ง 2 ตัวก่อน ไม่งั้น port 3000/4000 ชนกัน

```bash
docker compose up -d --build --wait   # postgres + api + web (production build)
docker compose ps                     # ทั้ง 3 ตัวต้อง healthy
docker compose logs -f api            # ดู log
docker compose down                   # หยุด (ข้อมูลยังอยู่)
```

- ใน compose ตัว api ต่อ DB ด้วย `postgres:5432` (ชื่อ service) และ web ต่อ api ด้วย `http://api:4000` compose ตั้งให้เอง ไม่ได้ใช้ `DATABASE_URL`/`API_URL` จาก `.env`
- ใช้จาก `.env` แค่ `ADMIN_TOKEN`
- api migrate ให้เองตอน start และ seed ให้ถ้า DB ว่าง
- แก้โค้ดแล้วต้อง `--build` ใหม่ (ไม่มี hot reload)

## 7. รัน test

```bash
docker compose up -d --wait postgres   # integration test ใช้ Postgres จริง (booking_test)
pnpm test                              # unit + integration + component ทุก package
pnpm lint && pnpm typecheck
pnpm test:coverage                     # พร้อม coverage
pnpm verify                            # lint + typecheck + coverage รวดเดียว (ก่อนเปิด PR)
```

รัน test เฉพาะ package หรือเฉพาะไฟล์

```bash
pnpm --filter @omega/api test
pnpm --filter @omega/web test test/Input.test.tsx
```

### E2E (Playwright, iPhone 13)

e2e รันกับ production build บน :3000 จึงต้องใช้แบบ B

```bash
docker compose up -d --build --wait
pnpm --filter @omega/web exec playwright install --with-deps webkit   # ครั้งแรกครั้งเดียว
pnpm e2e
```

ต้องการวิดีโอทุก test: `E2E_VIDEO=1 pnpm e2e` (ไฟล์อยู่ที่ `apps/web/test-results`)

## 8. ล้างข้อมูล

| อยากทำอะไร | คำสั่ง |
|---|---|
| reset ข้อมูล demo (ล้าง booking/hold แล้ว seed ใหม่) | `pnpm --filter @omega/api db:seed` |
| reset ผ่าน api (ตอน api รันอยู่) | `curl -X POST -H "x-admin-token: <ADMIN_TOKEN>" localhost:3000/api/admin/reset` |
| ลบ DB ทิ้งทั้งหมดแล้วเริ่มใหม่ | `docker compose down -v` แล้วทำข้อ 3-4 ใหม่ |

## 9. Error ที่เจอบ่อย

| อาการ | สาเหตุ | แก้ |
|---|---|---|
| `connect ECONNREFUSED 127.0.0.1:5432` | Postgres ยังไม่เปิด | `docker compose up -d --wait postgres` |
| `Invalid or missing env: DATABASE_URL` (หรือ `ADMIN_TOKEN`) | ไม่มี `.env` หรือค่าไม่ครบ (`ADMIN_TOKEN` สั้นกว่า 16 ตัว) | `cp .env.example .env` แล้วแก้ `ADMIN_TOKEN` |
| `Bind for 127.0.0.1:5432 failed: port is already allocated` | มี Postgres ตัวอื่นในเครื่องใช้ 5432 อยู่ | ปิดตัวนั้น (เช่น `brew services stop postgresql`) |
| `EADDRINUSE :4000` / `:3000` | `pnpm dev` กับ docker compose รันพร้อมกัน | หยุดอันใดอันหนึ่ง |
| `database "booking_test" does not exist` | volume เก่าสร้างก่อนมี `postgres-init.sql` | `docker compose down -v` แล้วเปิดใหม่ |
| `bad option: --env-file-if-exists` | Node ต่ำกว่า 22.9 | อัปเดต Node (`nvm install 22`) |
| `Cannot connect to the Docker daemon` | Docker Desktop ยังไม่เปิด | เปิด Docker Desktop แล้วรอให้ขึ้น |
| หน้าเว็บขึ้น error + ปุ่ม "ลองใหม่" | api ไม่ได้รัน หรือ `API_URL` ผิด | เปิด api แล้วเช็ก `curl localhost:4000/health` |
| แก้ `API_URL` แล้วไม่มีผล | ค่าถูกฝังตอน build | restart `pnpm --filter @omega/web dev` หรือ `docker compose up -d --build web` |

## สรุปสั้น (copy ไปรันได้เลย)

```bash
pnpm install
cp .env.example .env                       # แก้ ADMIN_TOKEN ≥16 ตัว
docker compose up -d --wait postgres
pnpm --filter @omega/api db:migrate
pnpm --filter @omega/api db:seed
pnpm --filter @omega/api dev               # terminal 1 ➝ :4000
pnpm --filter @omega/web dev               # terminal 2 ➝ :3000
```
