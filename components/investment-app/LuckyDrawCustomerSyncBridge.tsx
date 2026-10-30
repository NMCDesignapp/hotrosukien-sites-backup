'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useInvestmentStore } from '@/lib/investment-store';

export function LuckyDrawCustomerSyncBridge() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== '/lucky-draw') return;

    let stopped = false;
    let customerTimer: number | null = null;
    let fullTimer: number | null = null;

    const refreshCustomers = async () => {
      if (stopped) return;
      await useInvestmentStore.getState().refreshCustomers();
    };

    const refreshAll = async () => {
      if (stopped) return;
      await useInvestmentStore.getState().loadAll({ silent: true });
    };

    // AppShell is only a loading gate; it does not preload the Zustand store.
    // Always hydrate the lucky-draw page from the shared APIs immediately.
    void refreshAll();

    customerTimer = window.setInterval(() => void refreshCustomers(), 2500);
    fullTimer = window.setInterval(() => void refreshAll(), 15000);

    const handleFocus = () => {
      void refreshAll();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refreshAll();
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      stopped = true;
      if (customerTimer) window.clearInterval(customerTimer);
      if (fullTimer) window.clearInterval(fullTimer);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [pathname]);

  return null;
}
