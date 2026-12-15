'use client';

import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

export type TicketQrProps = {
  /** Text to encode. A path (`/bookings/OMG-…`) becomes an absolute URL on this site. */
  value: string;
  /** Accessible name of the image. */
  label: string;
  className?: string;
};

/** QR code as an SVG image, always on a white square so phone cameras can read it (DESIGN.md §4). */
export function TicketQr({ value, label, className }: TicketQrProps) {
  const [qr, setQr] = useState<{ src: string; value: string }>();

  useEffect(() => {
    let alive = true;
    const text = value.startsWith('/') ? `${window.location.origin}${value}` : value;
    void QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).then(
      (svg) => {
        if (alive)
          setQr({ src: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`, value: text });
      },
    );
    return () => {
      alive = false;
    };
  }, [value]);

  return (
    // The code sits inside a 12px white margin, laid out absolutely so the box stays a square
    // of the width it is given, with or without the image (no jump when the QR arrives).
    <div className={`relative aspect-square rounded-control bg-primary-fg ${className ?? ''}`}>
      {qr ? (
        // eslint-disable-next-line @next/next/no-img-element -- data: URL, nothing to optimise
        <img
          src={qr.src}
          alt={label}
          data-value={qr.value}
          className="absolute inset-3 size-[calc(100%-1.5rem)]"
        />
      ) : (
        <div role="status" aria-label="กำลังสร้าง QR" className="absolute inset-3" />
      )}
    </div>
  );
}
