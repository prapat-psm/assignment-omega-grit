# Versioning & tags

## กติกา

1. **เลขเดียวทั้ง monorepo** (fixed mode): root, `apps/*`, `packages/*` ใช้ `version` เดียวกันเสมอ เพราะ `api` + `web` deploy คู่กัน และ `shared` เป็น private ไม่ได้ publish
2. **`package.json` (root) คือแหล่งความจริงที่เดียว** ห้ามสร้าง tag เอง ให้ workflow `tag-release.yml` สร้าง `v<version>` บน `main` หลัง release PR merge
3. **bump ตอนเปิด release PR** (`develop ➝ main`) ไม่ bump ในทุก feature PR
4. เลขตาม [SemVer](https://semver.org/lang/th/) ช่วง `0.y.z` = ยังเปลี่ยนได้ตลอด

| ใน release มี | bump | ตัวอย่าง |
|---|---|---|
| `feature` อย่างน้อย 1 | เลขกลาง (minor) | `0.1.0 ➝ 0.2.0` |
| มีแค่ `fix` / `hotfix` / `cosmetic` / `chore` | เลขท้าย (patch) | `0.2.0 ➝ 0.2.1` |
| flow ครบ พร้อม demo จริง | `1.0.0` | |

## ขั้นตอน release

```bash
git switch develop && git pull
git switch -c chore/release-v0.2.0
pnpm version:set 0.2.0          # แก้ทุก package.json
pnpm version:check              # เช็กว่าเท่ากันหมด
git commit -am "chore(config): bump version to 0.2.0"
# PR ➝ develop (Rebase and merge) แล้วเปิด release PR develop ➝ main ชื่อ "release: v0.2.0"
```

หลัง merge release PR (Create a merge commit) ➝ `tag-release.yml` สร้าง tag `v0.2.0` + GitHub Release (release notes อัตโนมัติ)

## ด่านที่ CI ตรวจให้

| check | ที่ไหน | กันอะไร |
|---|---|---|
| `version-bumped` | `branch-policy.yml` (PR เข้า `main`) | ลืม bump หรือ package เลขไม่ตรงกัน ➝ PR แดง |
| `Check versions match` | `tag-release.yml` (push `main`) | tag จากเลขที่ไม่ตรงกัน |
| tag มีอยู่แล้ว | `tag-release.yml` | tag ซ้ำ ➝ ข้าม ไม่พัง |

## ดูว่า production รันเวอร์ชันไหน

- GitHub ➝ Releases / tags
- (Task 3) `GET /health` คืน `{ status: 'ok', version }` จาก `package.json`
