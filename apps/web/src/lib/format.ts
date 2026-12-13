const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000; // Asia/Bangkok is UTC+7 all year (no DST).

// Fixed tables instead of Intl: browsers and Node ship different ICU data for Thai
// (e.g. "ส." vs "เสาร์"), which would make server and client HTML disagree.
const WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * ISO date-time ➝ Thai label in Bangkok time, Gregorian year (DESIGN.md §5).
 * `"2026-12-19T12:00:00Z"` ➝ `"ส. 19 ธ.ค. 2026 · 19:00"`.
 */
export function formatEventDate(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) throw new RangeError(`not a date: ${iso}`);
  const d = new Date(ms + BANGKOK_OFFSET_MS);
  const date = `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  return `${date} · ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}
