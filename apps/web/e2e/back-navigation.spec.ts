import { expect, test } from '@playwright/test';
import { freeSeats, holdFirstFreeSeat, holdLastFrame, resetDemo, zoneUrl } from './helpers';

/*
 * Next 16 Cache Components keeps left pages alive (hidden) and shows the same instance again
 * on the way back. These two flows broke because of that, so they run in a real browser.
 */
test.beforeEach(async ({ request }) => resetDemo(request));
test.afterEach(({ page }) => holdLastFrame(page));

test('เปลี่ยนที่นั่ง ➝ pick other seats ➝ the lock button works again', async ({ page, request }) => {
  await page.goto(await zoneUrl(request));
  await holdFirstFreeSeat(page);

  await page.getByRole('button', { name: 'เปลี่ยนที่นั่ง' }).click();
  await expect(page).toHaveURL(/\/zones\/[0-9a-f-]{36}\?qty=1$/);

  // The old pick is still ticked: untick it, pick another seat.
  await page.getByRole('button', { name: /ที่เลือก$/ }).click();
  await freeSeats(page).nth(1).click();
  const confirm = page.getByRole('button', { name: /^ยืนยัน 1 ที่นั่ง/ });
  await expect(confirm).toBeEnabled();
  await confirm.click();

  await expect(page).toHaveURL(/\/checkout\/[0-9a-f-]{36}$/);
});

test('after paying, browser back never shows checkout or payment again', async ({
  page,
  request,
}) => {
  await page.goto(await zoneUrl(request));
  await holdFirstFreeSeat(page);
  await page.getByLabel('ชื่อ-นามสกุล').fill('ทดสอบ ระบบ');
  await page.getByLabel('อีเมล').fill('test@example.com');
  await page.getByLabel('เบอร์โทรศัพท์').fill('0812345678');
  await page.getByRole('button', { name: 'ถัดไป: ชำระเงิน' }).click();
  await page.getByRole('radio', { name: /PromptPay/ }).check();
  await page.getByRole('button', { name: /^ชำระเงิน .*\(จำลอง\)/ }).click();
  await expect(page).toHaveURL(/\/bookings\/OMG-[A-Z0-9]+$/, { timeout: 10_000 });
  const ticketUrl = page.url();

  await page.goBack();

  await expect(page).toHaveURL(ticketUrl);
  await expect(page.getByRole('heading', { name: 'จองสำเร็จ!' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ถัดไป: ชำระเงิน' })).toBeHidden();
});
