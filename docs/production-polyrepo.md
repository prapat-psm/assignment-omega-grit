## Production: ถ้าแยกเป็น polyrepo

Assignment นี้ใช้ monorepo เพราะทำคนเดียวและต้องทำให้ทันภายใน 4 วัน ถ้าเป็นงาน production ที่มีหลายทีม ควรแยกเป็น 4 repo และให้ FE กับ BE ตกลงกันผ่าน contract (OpenAPI) แทนการ import โค้ดหากันตรงๆ

### ทำไม production ถึงแยก repo

- **Ownership ชัด:** แต่ละทีมเป็นเจ้าของ repo ของตัวเอง ตั้ง CODEOWNERS, review และสิทธิ์เข้าถึงแยกกันได้
- **Deploy อิสระ:** ทีม web ปล่อยงานวันละหลายรอบได้ โดยไม่ต้องรอ api และถ้าต้อง rollback ก็ย้อนเฉพาะ repo ที่มีปัญหา
- **ลดผลกระทบเมื่อพัง:** CI ของ repo หนึ่งพังจะไม่ขวาง repo อื่น และสิทธิ์ของ secret ก็แยกตาม repo
- **Scale ทีม:** คนใหม่เข้าทีมไหนก็ clone แค่ repo ของทีมนั้น ทำให้ build เร็วและ context เล็กกว่า

### แต่ละ repo ทำอะไร

| Repo | หน้าที่ | ทำไมต้องแยก | Deploy |
|---|---|---|---|
| booking-web | Next.js: หน้าจอ, SSR, proxy /api | release ตาม UI ได้บ่อย | Vercel/Railway |
| booking-api | Hono: business logic, holds/bookings, **DB migrations** | DB ควรมีเจ้าของคนเดียว schema จะได้ไม่ถูกแก้จากหลายที่ | Docker image ➝ registry ➝ deploy |
| booking-contracts | OpenAPI spec / Zod schemas + client ที่ generate ออกมา | เป็นข้อตกลงกลางระหว่าง FE กับ BE และมี version ชัด | publish เป็น npm package (GitHub Packages) |
| booking-infra | IaC (Terraform/Railway config), docker-compose สำหรับ dev, config ต่อ env | การเปลี่ยน infra ต้องมีคน review แยก และ audit ได้ | terraform apply / pipeline |
| (เพิ่มเมื่อโต) booking-worker | รับงานจาก queue: ส่งอีเมล, ออก e-ticket, ล้าง hold | งานหนักแยกออกจาก request path และ scale แยกได้ | Docker image |

### Contract-first: กัน FE กับ BE ไม่ตรงกัน

1. api เขียน route พร้อม Zod schema ด้วย `@hono/zod-openapi` แล้วสร้าง `openapi.json` ออกมาอัตโนมัติ
2. CI ของ api publish spec ไปที่ booking-contracts พร้อมขึ้น version แบบ semver
3. web generate type ด้วย `openapi-typescript` แล้วเรียก api ผ่าน `openapi-fetch` ซึ่งเช็ก type ได้ทั้ง request และ response
4. CI ของ web ตรวจกับ contract เวอร์ชันล่าสุด ถ้ามี breaking change build จะพังตั้งแต่ใน CI ไม่ไปพังบน production

```ts
// booking-api
const createHold = createRoute({
  method: "post", path: "/holds",
  request: { body: { content: { "application/json": { schema: HoldReq } } } },
  responses: { 201: { content: { "application/json": { schema: HoldRes } }, description: "created" } },
});

// booking-web
import createClient from "openapi-fetch";
import type { paths } from "@omega/booking-contracts";
const api = createClient<paths>({ baseUrl: process.env.API_URL });
const { data, error } = await api.POST("/holds", { body: { eventId, zoneId, seatIds } });
```

### กติกาที่ต้องมีเมื่อใช้ polyrepo

- **Expand ➝ migrate ➝ contract:** api ต้องรองรับทั้ง field เก่าและใหม่ก่อน แล้ว web ค่อยย้ายมาใช้ของใหม่ สุดท้ายจึงลบของเก่าออก ห้าม deploy breaking change พร้อมกันทั้ง 2 ฝั่ง
- **DB migration อยู่ใน booking-api ที่เดียว** และต้องเข้ากันได้กับโค้ดเวอร์ชันก่อนหน้า (backward compatible) เพื่อให้ rollback ได้
- **Local dev:** `booking-infra/docker-compose.yml` ดึง image ล่าสุดของ api และ postgres มารัน ทีม web จึงไม่ต้อง build api เอง
- **Versioning:** contracts ใช้ semver ส่วน image ใช้ tag ตาม git SHA เพื่อให้ trace ได้ว่า production รันโค้ดเวอร์ชันไหน

### เลือกแบบไหนเมื่อไหร่

| สถานการณ์ | เลือก |
|---|---|
| ทีมเดียวหรือทำคนเดียว, ต้องการความเร็ว (assignment นี้) | Monorepo |
| หลายทีม, รอบ deploy ต่างกัน, เจ้าของต่างกัน | Polyrepo + contract-first |
| หลายทีม แต่อยากได้ atomic change | Monorepo + Turborepo/Nx + CODEOWNERS |
