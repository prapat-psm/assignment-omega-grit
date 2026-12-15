import { ExpiredSheet } from '@/components/ExpiredSheet';
import { loadHold } from '../loadHold';
import { PaymentStep } from './PaymentStep';

type Props = { params: Promise<{ holdId: string }> };

/** Screen 4b: mock payment = the last step that turns the hold into a booking (spec §12.2). */
export default async function PaymentPage({ params }: Props) {
  const { holdId } = await params;
  const hold = await loadHold(holdId);

  return hold ? (
    <PaymentStep hold={hold} />
  ) : (
    <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-4 px-4 py-3">
      <ExpiredSheet href="/" />
    </main>
  );
}
