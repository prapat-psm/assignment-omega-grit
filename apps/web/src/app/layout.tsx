import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Omega Concert · จองบัตรคอนเสิร์ต',
  description: 'เลือกงาน เลือกโซน เลือกที่นั่ง แล้วจองได้ในไม่กี่ขั้นตอน',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
