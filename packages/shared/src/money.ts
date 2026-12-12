/**
 * Integer satang ➝ Thai baht label.
 * `650000` ➝ `"฿6,500"`, `650050` ➝ `"฿6,500.50"`.
 */
export function formatSatang(satang: number): string {
  if (!Number.isInteger(satang)) {
    throw new RangeError(`satang must be an integer, got ${satang}`);
  }
  const hasSatang = satang % 100 !== 0;
  const baht = (satang / 100).toLocaleString('en-US', {
    minimumFractionDigits: hasSatang ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `฿${baht}`;
}
