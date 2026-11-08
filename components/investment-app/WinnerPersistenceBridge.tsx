'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { LUCKY_DRAW_WINNERS_STORAGE_KEY } from '@/lib/excel-customers';

export function WinnerPersistenceBridge() {
  const pathname = usePathname();

  useEffect(() => {
    // The draw page manages its own result synchronization.
    // The customer list only needs a copy for the Excel export.
    if (pathname !== '/') return;

    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const sync = async () => {
      try {
        const response = await fetch('/api/lucky-draw-winners', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = await response.json<{ success: boolean; winners: unknown[] }>();
        if (!controller.signal.aborted && data.success && Array.isArray(data.winners)) {
          const serialized = JSON.stringify(data.winners);
          if (localStorage.getItem(LUCKY_DRAW_WINNERS_STORAGE_KEY) !== serialized) {
            localStorage.setItem(LUCKY_DRAW_WINNERS_STORAGE_KEY, serialized);
          }
        }
      } catch {
        // The customer list remains available during a failed refresh.
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(sync, 3500);
      }
    };

    void sync();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [pathname]);

  return null;
}
