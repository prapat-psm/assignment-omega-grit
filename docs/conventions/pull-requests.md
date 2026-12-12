# Pull request convention

งานระดับ feature ทุกชิ้นต้องเข้า `develop` (UAT) ผ่าน PR เท่านั้น และต้องผ่าน CI + อ่าน AI coach review ก่อน merge. `main` (Production) รับ PR จาก `develop` เท่านั้น ดู `docs/conventions/branching.md`

## Title

```
<type>: <สรุปสั้น ๆ ว่าได้อะไร>
```

| type | ใช้เมื่อ |
|---|---|
| `feature` | ได้ความสามารถใหม่ |
| `cosmetic` | หน้าตา/ข้อความเท่านั้น logic ไม่เปลี่ยน |
| `fix` | แก้ bug ที่ยังไม่ขึ้น production |
| `hotfix` | แก้ของที่ deploy แล้วพัง (merge ได้เร็ว แต่ CI ต้องเขียว) |
| `modifier` | ปรับ/refactor ของเดิม |

งานที่ไม่ใช่ product (docs, CI, tooling) ใช้ `chore:` / `docs:` / `ci:` ได้

ตัวอย่าง: `feature: เลือกที่นั่งบนผังและล็อก 10 นาที`, `fix: กดจองซ้ำแล้วได้ 2 booking`

## Description (ภาษาไทยง่าย ๆ)

ใช้ template ใน `.github/pull_request_template.md` (GitHub เติมให้อัตโนมัติ) มี 4 ส่วน:

1. **ทำอะไร** สรุป 1-3 บรรทัด เหมือนเล่าให้คนไม่ได้เขียนโค้ดฟัง
2. **ทำไม** ปัญหา/requirement ที่มาของงาน (ลิงก์ plan task หรือ issue)
3. **ทำงานยังไง** flow หลัก + ไฟล์สำคัญ, เรียงตาม commit
4. **ผลเทส** วางผลจริง: unit test, coverage (functions %), e2e, และวิธีลองเอง

## กติกาเล็ก ๆ

- PR ละ 1 เป้าหมาย; ถ้า diff > ~400 บรรทัด (ไม่นับ lockfile/snapshot) ให้แตก PR
- commit ข้างในตาม `docs/conventions/commits.md`
- Merge เข้า `develop` แบบ **Rebase and merge** เพื่อเก็บ commit แยกชั้นไว้ (squash จะรวมทุกชั้นเป็นก้อนเดียว ทำให้ revert ทีละชั้นไม่ได้)
- Release `develop ➝ main` ใช้ **Create a merge commit**
- ไม่ใส่ข้อความ AI co-author / "Generated with Claude Code" ใน PR
- AI coach comment ไม่ใช่คำสั่ง: ตอบหรือแก้ทุกข้อที่เป็น 🔴 ก่อน merge
