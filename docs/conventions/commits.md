# Commit convention

> เป้าหมาย: 1 commit = 1 เรื่อง + 1 ชั้นของโค้ด เพื่อให้ `git revert`, `git cherry-pick`, `git rebase` ทำได้ทีละชิ้นโดยไม่ลากของอื่นมาด้วย

## รูปแบบ

```
<type>(<scope>): <สรุปสั้น ๆ ภาษาอังกฤษ, ตัวเล็ก, ไม่มีจุดท้าย>

<body (ถ้ามี): ทำไมถึงเปลี่ยน ภาษาไทยหรืออังกฤษก็ได้>
```

ตัวอย่าง

```
feature(shared): add seat price formatter
feature(component): add SeatMap with selectable seats
fix(api-route): return 410 when hold expired
cosmetic(component): align countdown badge on mobile
```

## type (ใช้ชุดเดียวกับ PR title)

| type | ใช้เมื่อ | ตัวอย่าง |
|---|---|---|
| `feature` | เพิ่มความสามารถใหม่ที่ user หรือระบบเห็น | `feature(hook): add useSeatStream` |
| `cosmetic` | เปลี่ยนหน้าตา/ข้อความ/spacing โดย logic ไม่เปลี่ยน | `cosmetic(page): tweak event card spacing` |
| `fix` | แก้ bug ที่เจอระหว่างพัฒนา (ยังไม่ขึ้น production) | `fix(service): release hold on back` |
| `hotfix` | แก้ด่วนของที่ deploy แล้วพัง (production / demo) | `hotfix(db): add missing seat index` |
| `modifier` | ปรับ/refactor ของเดิม พฤติกรรมเดิมหรือเปลี่ยนเล็กน้อย | `modifier(helper): rename maskPhone args` |
| `test` | เพิ่ม/แก้ test อย่างเดียว | `test(service): cover double submit` |
| `docs` | เอกสาร, README, plan | `docs: add commit convention` |
| `chore` | dependency, config, script ที่ไม่ใช่ CI | `chore(config): add prettier` |
| `ci` | GitHub Actions | `ci: add e2e job` |

## scope = "ชั้น" ของโค้ด (ห้ามรวมหลายชั้นใน commit เดียว)

| scope | ที่อยู่ |
|---|---|
| `shared` | `packages/shared` (Zod schema, type, constant) |
| `helper` | pure function (`lib/`, `utils/`) ใน app ใด app หนึ่ง |
| `db` | `apps/api/src/db` schema, migration, seed |
| `service` | business logic ใน api (holds, bookings) |
| `api-route` | Hono route / handler |
| `hook` | React hook (`apps/web/src/hooks`) |
| `component` | React component |
| `page` | Next.js route (`app/**/page.tsx`, `layout.tsx`) |
| `e2e` | Playwright |
| `config` | eslint, tsconfig, vitest, docker |

ถ้าไม่ชัดว่าอยู่ชั้นไหน ให้ดูว่า "ถ้า revert commit นี้ อะไรพังบ้าง" ควรพังแค่ชั้นเดียว

## กติกา

1. **ลำดับ commit ตาม dependency**: `shared` ➝ `helper` / `db` ➝ `service` ➝ `api-route` ➝ `hook` ➝ `component` ➝ `page`. ทุก commit ต้อง build + test ผ่านได้เอง
2. **test อยู่ commit เดียวกับโค้ดที่มัน test** (TDD) เพื่อ revert แล้วไม่เหลือ test ค้าง
3. **ห้ามผสม** `cosmetic` กับ `feature`/`fix` ใน commit เดียว (reviewer จะหา logic ที่เปลี่ยนไม่เจอ)
4. ถ้า format ทั้งไฟล์ด้วย prettier ให้แยกเป็น `chore(config): format` ต่างหาก
5. subject ≤ 72 ตัวอักษร, ใช้ imperative (`add`, `fix`, `remove`) ไม่ใช้ `added`
6. ไม่ใส่ `Co-Authored-By` / `Claude-Session` หรือ trailer ของ AI ใด ๆ

## Workflow ที่แนะนำ

```bash
git add -p packages/shared          # เลือกเฉพาะชั้น shared
git commit -m "feature(shared): add hold schema"

git add -p apps/api/src/services
git commit -m "feature(service): create hold with row lock"

git log --oneline -5                # เช็คว่าแต่ละ commit เป็นชั้นเดียว
```

แก้ commit ก่อนหน้าในชั้นเดียวกัน: `git commit --fixup <sha>` แล้ว `git rebase -i --autosquash develop` (เฉพาะ branch ตัวเอง ก่อน merge)
