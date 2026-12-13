import { expect, test } from '@playwright/test';
import { freeSeats, holdFirstFreeSeat, holdLastFrame, resetDemo, sql, zoneUrl } from './helpers';

test.beforeEach(async ({ request }) => resetDemo(request));
test.afterEach(({ page }) => holdLastFrame(page));

test('happy path: event ➝ GOLD ➝ 2 seats ➝ contact ➝ PromptPay ➝ e-ticket', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('main').getByRole('link').first().click();
  await expect(page).toHaveURL(/\/events\/[a-z0-9-]+$/);

  await page.getByRole('button', { name: /^GOLD/ }).click();
  await page.getByRole('button', { name: 'เพิ่มจำนวนบัตร' }).click();
  await page.getByRole('link', { name: 'เลือกที่นั่ง' }).click();
  await expect(page).toHaveURL(/\/zones\/[0-9a-f-]{36}\?qty=2$/);

  await freeSeats(page).nth(0).click();
  await expect(page.getByText(/^เลือกแล้ว 1\/2/)).toBeVisible();
  await freeSeats(page).nth(0).click(); // the first one is "ที่เลือก" now
  await expect(page.getByText(/^เลือกแล้ว 2\/2/)).toBeVisible();
  await page.getByRole('button', { name: /^ยืนยัน 2 ที่นั่ง/ }).click();
  await expect(page).toHaveURL(/\/checkout\/[0-9a-f-]{36}$/);

  await page.getByLabel('ชื่อ-นามสกุล').fill('ทดสอบ ระบบ');
  await page.getByLabel('อีเมล').fill('test@example.com');
  await page.getByLabel('เบอร์โทรศัพท์').fill('0812345678');
  await page.getByRole('button', { name: 'ถัดไป: ชำระเงิน' }).click();
  await expect(page).toHaveURL(/\/payment$/);
  await expect(page.getByRole('note').filter({ hasText: 'ไม่มีการตัดเงินจริง' })).toBeVisible();

  await page.getByRole('radio', { name: /PromptPay/ }).check();
  await page.getByRole('button', { name: /^ชำระเงิน ฿9,000 \(จำลอง\)/ }).click();

  await expect(page).toHaveURL(/\/bookings\/OMG-[A-Z0-9-]+$/, { timeout: 10_000 });
  await expect(page.getByRole('heading', { name: 'จองสำเร็จ!' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^QR ของการจอง OMG-/ })).toBeVisible();
  await expect(page.getByText('08*****678', { exact: true })).toBeVisible();
  await expect(page.getByText('0812345678')).toHaveCount(0); // PII stays masked
});

test('checkout form: bad phone shows a Thai error and stays on the page', async ({
  page,
  request,
}) => {
  await page.goto(await zoneUrl(request));
  await holdFirstFreeSeat(page);
  const url = page.url();

  await page.getByLabel('ชื่อ-นามสกุล').fill('ทดสอบ ระบบ');
  await page.getByLabel('อีเมล').fill('test@example.com');
  await page.getByLabel('เบอร์โทรศัพท์').fill('123');
  await page.getByRole('button', { name: 'ถัดไป: ชำระเงิน' }).click();

  await expect(page.getByText('เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก')).toBeVisible();
  expect(page.url()).toBe(url);
});

test('hold runs out on checkout ➝ expired sheet with a way back to the seats', async ({
  page,
  request,
}) => {
  await page.goto(await zoneUrl(request));
  await holdFirstFreeSeat(page);
  const holdId = page.url().split('/').pop()!;

  // 2 s left instead of 10 min. Not "already expired": the 30 s sweeper could delete the hold
  // first and turn this into a 404. This way the page's own countdown reaches zero.
  sql(
    `UPDATE seat_holds SET expires_at = now() + interval '2 seconds' WHERE hold_id = '${holdId}'`,
  );
  await page.reload();

  const sheet = page.getByRole('dialog', { name: 'หมดเวลาจองที่นั่ง' });
  await expect(sheet).toBeVisible({ timeout: 5_000 });
  await expect(sheet.getByRole('link', { name: 'เลือกที่นั่งใหม่' })).toBeVisible();
});

test('unknown event ➝ not-found page, not a crash', async ({ page }) => {
  // No status check: with streaming (cacheComponents) the 200 header is already sent when
  // notFound() runs, so Next marks the page noindex instead. What the user sees is the test.
  await page.goto('/events/nope');
  await expect(page.getByRole('heading', { name: 'ไม่พบหน้าที่ต้องการ' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'กลับหน้าแรก' })).toBeVisible();
});

test.describe('375 px wide (small phone)', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('no page scrolls sideways', async ({ page, request }) => {
    const noSideScroll = async (where: string) => {
      const [scroll, client] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(scroll, `${where} is wider than the screen`).toBeLessThanOrEqual(client);
    };

    await page.goto('/');
    await noSideScroll('event list');
    const zone = await zoneUrl(request, 'SILVER'); // widest rows
    await page.goto(zone.replace(/\/zones\/.*/, ''));
    await noSideScroll('event detail');
    await page.goto(zone);
    await noSideScroll('seat map');

    await holdFirstFreeSeat(page);
    await noSideScroll('checkout');
    await page.getByLabel('ชื่อ-นามสกุล').fill('ทดสอบ ระบบ');
    await page.getByLabel('อีเมล').fill('test@example.com');
    await page.getByLabel('เบอร์โทรศัพท์').fill('0812345678');
    await page.getByRole('button', { name: 'ถัดไป: ชำระเงิน' }).click();
    await expect(page).toHaveURL(/\/payment$/);
    await noSideScroll('payment');
    await page.getByRole('radio', { name: /PromptPay/ }).check();
    await page.getByRole('button', { name: /^ชำระเงิน .*\(จำลอง\)/ }).click();
    await expect(page).toHaveURL(/\/bookings\/OMG-/, { timeout: 10_000 });
    await noSideScroll('e-ticket');
  });
});
