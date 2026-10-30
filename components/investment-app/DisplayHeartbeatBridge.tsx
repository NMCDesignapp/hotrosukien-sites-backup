'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

export function DisplayHeartbeatBridge() {
  const pathname = usePathname();

  useEffect(() => {
    const surface = pathname === '/lucky-draw' ? 'lucky-draw' : pathname === '/' ? 'main' : '';
    if (!surface) return;

    let stopped = false;
    const beat = async () => {
      if (stopped || document.visibilityState === 'hidden') return;
      try {
        await fetch('/api/display-heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ surface }),
          keepalive: true,
        });
      } catch {
        // Heartbeat is advisory; the display must keep running even if it fails.
      }
    };

    void beat();
    const timer = window.setInterval(() => void beat(), 2500);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void beat();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [pathname]);

  return null;
}
