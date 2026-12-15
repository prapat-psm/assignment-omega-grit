import type { ReactNode } from 'react';

/** One block of the /dev/ui preview: a heading and what it shows. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-h2 font-semibold">{title}</h2>
      {children}
    </section>
  );
}
