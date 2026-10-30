'use client';

import { usePathname } from 'next/navigation';

export function CustomerAmbientTone() {
  const pathname = usePathname();
  if (pathname !== '/') return null;
  return (
    <style>{`
      .event-luxury-main.hnkh-surface-page,
      .hnkh-surface-page {
        background: radial-gradient(ellipse at 25% 8%, #1c3b6c 0%, transparent 52%),
          linear-gradient(155deg, #112746 0%, #0b1e36 100%) !important;
        background-size: cover !important;
        box-shadow: inset 0 0 120px rgba(4,12,26,.18) !important;
      }
      .hnkh-surface-page::before { background: none !important; }
      .hnkh-surface-header,
      .hnkh-surface-filter,
      .hnkh-surface-summary-card {
        background: linear-gradient(145deg, #192f57, #1d3c70) !important;
        border-color: rgba(244,216,123,.62) !important;
      }
      .hnkh-surface-filter input,
      .hnkh-surface-filter select,
      .hnkh-surface-filter button[title='Bật cuộn tự động'],
      .hnkh-surface-filter button[title^='Tải file Excel'] {
        background: #0e1e39 !important;
        border-color: rgba(244,216,123,.42) !important;
      }
      .hnkh-surface-filter input:focus,
      .hnkh-surface-filter select:focus {
        border-color: #f5d870 !important;
      }
    `}</style>
  );
}
