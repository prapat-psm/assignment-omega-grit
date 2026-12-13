import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

const repoRoot = path.join(import.meta.dirname, '../../..');

/**
 * Record a video of every test: always in CI (the report is the proof a run really clicked
 * through the app), locally only with E2E_VIDEO=1 since recording costs CPU.
 */
export const RECORD_VIDEO = Boolean(process.env.CI || process.env.E2E_VIDEO);

/** A video lags the page a little: keep the last screen up for a moment so it is in the video. */
export async function holdLastFrame(page: Page): Promise<void> {
  if (RECORD_VIDEO) await page.waitForTimeout(1_000);
}

/** `docker compose <args>` from the repo root (the stack the tests run against). */
export function compose(...args: string[]): string {
  return execFileSync('docker', ['compose', ...args], { cwd: repoRoot, encoding: 'utf8' });
}

/** Run SQL on the compose database (test-only shortcuts like moving a hold's expiry). */
export function sql(query: string): string {
  return compose('exec', '-T', 'postgres', 'psql', '-U', 'booking', '-d', 'booking', '-tAc', query);
}

/** Wipe bookings and holds and load the seed again, so every test starts from the same seats. */
export async function resetDemo(request: APIRequestContext): Promise<void> {
  const token = process.env.ADMIN_TOKEN;
  if (!token) throw new Error('ADMIN_TOKEN is not set (root .env or the shell), e2e needs it');
  const res = await request.post('/api/admin/reset', { headers: { 'x-admin-token': token } });
  expect(res.status(), 'demo reset').toBe(200);
}

type EventDetail = { slug: string; zones: { id: string; name: string }[] };

/** Seat map URL of a zone of the first seeded event, read from the api (ids change on reset). */
export async function zoneUrl(request: APIRequestContext, zoneName = 'GOLD', qty = 1) {
  const events = (await (await request.get('/api/events')).json()) as { slug: string }[];
  const slug = events[0]!.slug;
  const event = (await (await request.get(`/api/events/${slug}`)).json()) as EventDetail;
  const zone = event.zones.find((z) => z.name === zoneName)!;
  return `/events/${slug}/zones/${zone.id}?qty=${qty}`;
}

/** Seat buttons a user can still pick, e.g. "แถว E ที่นั่ง 3 ว่าง". */
export const freeSeats = (page: Page) => page.getByRole('button', { name: /ที่นั่ง \d+ ว่าง$/ });

/** "แถว E ที่นั่ง 3 ว่าง" ➝ "แถว E ที่นั่ง 3", to find the same seat in another state. */
export const seatName = (label: string) => label.replace(/ \S+$/, '');

/** "แถว E ที่นั่ง 3" ➝ "E3", the way toasts name a seat ("ที่นั่ง E3 เพิ่งถูกจอง"). */
export const seatCode = (name: string) => name.replace(/^แถว (\S+) ที่นั่ง (\d+)$/, '$1$2');

/** Pick the first free seat and hold it; returns the seat's name. Page lands on checkout. */
export async function holdFirstFreeSeat(page: Page): Promise<string> {
  const seat = freeSeats(page).first();
  const name = seatName((await seat.getAttribute('aria-label'))!);
  await seat.click();
  await page.getByRole('button', { name: /^ยืนยัน 1 ที่นั่ง/ }).click();
  await expect(page).toHaveURL(/\/checkout\/[0-9a-f-]{36}$/);
  return name;
}
