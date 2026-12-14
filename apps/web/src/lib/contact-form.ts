import { zodResolver } from '@hookform/resolvers/zod';
import { ContactInfo } from '@omega/shared';
import type { FieldError, Resolver } from 'react-hook-form';

/** What the form holds while typing (before trim). Same shape as ContactInfo. */
export type ContactFormValues = ContactInfo;

/**
 * Thai copy for the checkout form. The shared schema keeps English messages for the API,
 * so the rules live in one place (packages/shared) and only the words change here.
 */
export const CONTACT_MESSAGES = {
  customerName: { required: 'กรอกชื่อ-นามสกุล', tooLong: 'ชื่อ-นามสกุลยาวได้ไม่เกิน 100 ตัวอักษร' },
  email: 'อีเมลไม่ถูกต้อง',
  phone: 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก',
} as const;

function thaiMessage(field: keyof ContactInfo, error: FieldError): string {
  if (field === 'customerName') {
    return error.type === 'too_big'
      ? CONTACT_MESSAGES.customerName.tooLong
      : CONTACT_MESSAGES.customerName.required;
  }
  return CONTACT_MESSAGES[field];
}

const sharedResolver = zodResolver(ContactInfo);

/**
 * react-hook-form resolver: validate with the shared ContactInfo schema, then swap the
 * English messages for Thai ones. A per-parse `error` map can't do this: zod v4 gives the
 * schema's own message (the phone regex has one) priority over it.
 */
export const contactResolver: Resolver<ContactFormValues, unknown, ContactInfo> = async (
  values,
  context,
  options,
) => {
  const result = await sharedResolver(values, context, options);
  const entries = Object.entries(result.errors) as [keyof ContactInfo, FieldError][];
  // New objects instead of editing the library's: safe if it ever returns frozen errors.
  const errors = Object.fromEntries(
    entries.map(([field, error]) => [field, { ...error, message: thaiMessage(field, error) }]),
  );
  return { ...result, errors } as typeof result;
};
