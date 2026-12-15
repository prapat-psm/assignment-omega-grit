import { ExpiredSheet } from '@/components/ExpiredSheet';
import { CheckoutStep } from './CheckoutStep';
import { loadHold } from '../loadHold';

type Props = { params: Promise<{ holdId: string }> };

/** Screen 4: countdown + order summary + contact form, then the mock payment page. */
export default async function CheckoutPage({ params }: Props) {
  const { holdId } = await params;
  const hold = await loadHold(holdId);

  const title = <h1 className="text-h1 font-semibold">ข้อมูลผู้จอง</h1>;

  return hold ? (
    <CheckoutStep hold={hold}>{title}</CheckoutStep>
  ) : (
    <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-4 px-4 py-3">
      {title}
      <ExpiredSheet href="/" />
    </main>
  );
}
