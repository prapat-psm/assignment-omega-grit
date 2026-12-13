import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import {
  RECORD_VIDEO,
  freeSeats,
  holdLastFrame,
  resetDemo,
  seatCode,
  seatName,
  zoneUrl,
} from './helpers';

/*
 * Two phones on the same seat map. These go through the real chain the demo uses:
 * browser ➝ next start (/api rewrite) ➝ api ➝ Postgres NOTIFY ➝ SSE back. The 2 s limits
 * match the "about 1 s" goal; polling (5 s) can't pass them, so a buffered stream fails here.
 */
const LIVE = 'อัปเดตสด';
const POLLING = 'อัปเดตทุก 5 วินาที';

test.beforeEach(async ({ request }) => resetDemo(request));

// Each phone is its own browser context. Close them after every test: a page left open keeps
// its stream and reacts to the next test's reset, adding load during the timing asserts.
// The video setting in the config only covers the built-in `page`; these contexts are made by
// hand, so they record (and attach to the report) on their own.
let phones: { context: BrowserContext; page: Page }[] = [];
test.afterEach(async ({}, testInfo) => {
  await Promise.all(phones.map(({ page }) => holdLastFrame(page)));
  await Promise.all(phones.map(({ context }) => context.close()));
  for (const [i, { page }] of phones.entries()) {
    const video = await page.video()?.path();
    if (video)
      await testInfo.attach(`phone ${'AB'[i] ?? i}`, { path: video, contentType: 'video/webm' });
  }
  phones = [];
});

async function phone(browser: Browser): Promise<Page> {
  const context = await browser.newContext(
    RECORD_VIDEO
      ? {
          recordVideo: { dir: test.info().outputPath('videos'), size: { width: 390, height: 664 } },
        }
      : {},
  );
  const page = await context.newPage();
  phones.push({ context, page });
  return page;
}

async function twoPhones(browser: Browser, url: string): Promise<[Page, Page]> {
  const open = async () => {
    const page = await phone(browser);
    await page.goto(url);
    return page;
  };
  return [await open(), await open()];
}

const seatButton = (page: Page, name: string, state: string) =>
  page.getByRole('button', { name: `${name} ${state}`, exact: true });

test('both phones show the live pill within 2 s (SSE passes the proxy)', async ({
  browser,
  request,
}) => {
  const [a, b] = await twoPhones(browser, await zoneUrl(request));
  await expect(a.getByText(LIVE)).toBeVisible({ timeout: 2_000 });
  await expect(b.getByText(LIVE)).toBeVisible({ timeout: 2_000 });
});

test('A holds a seat ➝ B sees it taken within 2 s', async ({ browser, request }) => {
  const [a, b] = await twoPhones(browser, await zoneUrl(request));
  await expect(b.getByText(LIVE)).toBeVisible({ timeout: 2_000 });

  const seat = freeSeats(a).first();
  const name = seatName((await seat.getAttribute('aria-label'))!);
  await seat.click();
  await a.getByRole('button', { name: /^ยืนยัน 1 ที่นั่ง/ }).click();
  await expect(a).toHaveURL(/\/checkout\//);

  await expect(seatButton(b, name, 'กำลังถูกจอง')).toBeDisabled({ timeout: 2_000 });
  await expect(seatButton(b, name, 'ว่าง')).toHaveCount(0);
});

test('A and B pick the same seat ➝ one gets it, the other is told', async ({
  browser,
  request,
}) => {
  const url = await zoneUrl(request);
  const a = await phone(browser);
  await a.goto(url);
  // B gets no stream: otherwise A's hold can reach B first and clear B's pick before B taps,
  // and the race this test is about (two POST /holds, one 409) never happens.
  const b = await phone(browser);
  await b.route('**/stream', (route) => route.abort());
  await b.goto(url);
  const name = seatName((await freeSeats(a).first().getAttribute('aria-label'))!);
  await seatButton(a, name, 'ว่าง').click();
  await seatButton(b, name, 'ว่าง').click();

  await Promise.all([
    a.getByRole('button', { name: /^ยืนยัน 1 ที่นั่ง/ }).click(),
    b.getByRole('button', { name: /^ยืนยัน 1 ที่นั่ง/ }).click(),
  ]);

  // Exactly one reaches checkout; the other stays on the map with the "just taken" toast.
  await expect
    .poll(() => [a, b].filter((p) => p.url().includes('/checkout/')).length, { timeout: 5_000 })
    .toBe(1);
  const loser = a.url().includes('/checkout/') ? b : a;
  await expect(
    loser.getByRole('alert').filter({ hasText: `ที่นั่ง ${seatCode(name)} เพิ่งถูกจอง` }),
  ).toBeVisible({ timeout: 5_000 });
  await expect(seatButton(loser, name, 'ว่าง')).toHaveCount(0);
});

test('stream blocked ➝ polling pill, seats still update within ~6 s', async ({
  browser,
  request,
}) => {
  const url = await zoneUrl(request);
  const b = await phone(browser);
  await b.route('**/stream', (route) => route.abort());
  await b.goto(url);
  // POLLING is also the text before the stream opens; the LIVE check at the end is the proof.
  await expect(b.getByText(POLLING)).toBeVisible();

  const a = await phone(browser);
  await a.goto(url);
  const seat = freeSeats(a).first();
  const name = seatName((await seat.getAttribute('aria-label'))!);
  await seat.click();
  await a.getByRole('button', { name: /^ยืนยัน 1 ที่นั่ง/ }).click();
  await expect(a).toHaveURL(/\/checkout\//);

  await expect(seatButton(b, name, 'กำลังถูกจอง')).toBeVisible({ timeout: 7_000 });
  // Seconds later, still no stream: the change above came from polling.
  await expect(b.getByText(POLLING)).toBeVisible();
  await expect(b.getByText(LIVE)).toHaveCount(0);
});
