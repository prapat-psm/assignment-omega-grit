import { expect, test } from '@playwright/test';
import { compose, holdLastFrame } from './helpers';

/*
 * API down: stop the real api container, not a mock, so this also proves the web container
 * keeps serving pages (its healthcheck doesn't depend on the api). Started again afterwards.
 */
test.describe.configure({ mode: 'serial' });
test.afterEach(({ page }) => holdLastFrame(page));
test.afterAll(() => {
  compose('up', '-d', '--wait', 'api');
});

test('api down ➝ home shows an error with retry, then recovers', async ({ page }) => {
  test.setTimeout(90_000);
  compose('stop', 'api');

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'โหลดข้อมูลไม่สำเร็จ' })).toBeVisible();
  const retry = page.getByRole('button', { name: 'ลองใหม่' });
  await expect(retry).toBeVisible();

  compose('up', '-d', '--wait', 'api');
  await retry.click();
  await expect(page.getByRole('heading', { name: 'คอนเสิร์ตที่เปิดขาย' })).toBeVisible({
    timeout: 10_000,
  });
});
