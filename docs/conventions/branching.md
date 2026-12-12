# Branching

| branch | หน้าที่ | รับ PR จาก |
|---|---|---|
| `main` | **Production** (deploy Railway จริง / demo) | `develop` เท่านั้น |
| `develop` | **UAT** (default branch, รวมงานก่อนขึ้น prod) | branch งานทุกตัว |
| `<type>/<short-name>` | งานแต่ละชิ้น แตกจาก `develop` | - |

type ของ branch ใช้ชุดเดียวกับ commit/PR: `feature/seat-map`, `fix/hold-expiry`, `cosmetic/event-card`, `modifier/rename-helpers`, `hotfix/missing-index`, `chore/ci-cache`

## Flow

```
feature/seat-map ──PR (Rebase and merge)──▶ develop (UAT) ──PR release (Create a merge commit)──▶ main (Production)
```

```bash
git switch develop && git pull
git switch -c feature/seat-map
# ...commit ตาม docs/conventions/commits.md...
git push -u origin feature/seat-map     # เปิด PR ➝ develop
```

## กติกา

1. **ทุก branch ต้องเข้า `develop` ก่อนเสมอ** ห้ามเปิด PR ตรงเข้า `main` (CI job `branch-policy` จะ fail)
2. `hotfix/*` ก็ผ่าน `develop` เหมือนกัน แล้วเปิด release PR `develop ➝ main` ทันที (เร็วแต่ไม่ข้ามขั้น)
3. Release PR `develop ➝ main` ตั้งชื่อ `release: v<x.y.z>` ต้อง bump version ก่อน (ดู `docs/conventions/versioning.md`) หลัง merge CI ติด tag `v<x.y.z>` ให้เอง และใช้ **Create a merge commit** เพื่อให้ `main` กับ `develop` มีประวัติเดียวกัน (ถ้า rebase/squash, SHA จะไม่ตรงกันและ PR ครั้งถัดไปจะ conflict)
4. ห้าม force push / ลบ `main` และ `develop`
5. ลบ branch งานหลัง merge

## Rulesets (GitHub)

ไฟล์ต้นฉบับอยู่ที่ `.github/rulesets/main.json` และ `develop.json` นำเข้าได้ที่ Settings → Rules → Rulesets → New ruleset → **Import a ruleset**

| | `main` | `develop` |
|---|---|---|
| ห้ามลบ / force push | ✓ | ✓ |
| ต้องผ่าน PR (approve 0 คนเพราะทำคนเดียว) | ✓ merge commit เท่านั้น | ✓ rebase เท่านั้น |
| check ที่ต้องผ่าน | `only-develop-to-main`, `version-bumped`, `detect`, `lint + typecheck + test + coverage` | `detect`, `lint + typecheck + test + coverage` |
