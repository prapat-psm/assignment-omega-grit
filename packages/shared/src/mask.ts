/**
 * `somchai@example.com` ➝ `so***@example.com`.
 * Always hides at least one char of the local part: `ab@x.com` ➝ `a***@x.com`, `a@x.io` ➝ `***@x.io`.
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  const visible = at === 1 ? 0 : at <= 2 ? 1 : 2;
  return `${email.slice(0, visible)}***${email.slice(at)}`;
}

/** `0812345678` ➝ `08*****678` (keep first 2 and last 3 digits). */
export function maskPhone(phone: string): string {
  if (phone.length <= 5) return '*'.repeat(phone.length);
  return `${phone.slice(0, 2)}${'*'.repeat(phone.length - 5)}${phone.slice(-3)}`;
}
