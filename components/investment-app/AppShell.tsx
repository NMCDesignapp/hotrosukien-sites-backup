'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AppLoadingScreen } from './AppLoadingScreen';

interface Props {
  children: React.ReactNode;
}

const DISPLAY_PATHS = new Set(['/', '/lucky-draw']);
const NAV_COMMAND = 'NAVIGATE_DISPLAY';
const LAST_NAV_COMMAND_KEY = 'nc-last-display-nav-command';

export function AppShell({ children }: Props) {
  const pathname = usePathname();
  const [isReady, setIsReady] = useState(false);
  const isLoginPage = pathname === '/login';
  const processedNavIds = useRef<Set<string>>(new Set());

  const handleComplete = useCallback(() => setIsReady(true), []);

  useEffect(() => {
    if (!DISPLAY_PATHS.has(pathname)) return;

    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;

    const scheduleNext = () => {
      if (!stopped) timer = setTimeout(poll, document.hidden ? 15000 : 1000);
    };

    const poll = async () => {
      try {
        controller = new AbortController();
        const response = await fetch('/api/commands', {
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = await response.json<any>().catch(() => ({}));
        if (!response.ok || !data?.success || !Array.isArray(data.commands)) return;

        for (const cmd of data.commands) {
          if (cmd?.command !== NAV_COMMAND || !cmd?.id) continue;
          if (processedNavIds.current.has(cmd.id)) continue;
          processedNavIds.current.add(cmd.id);

          let payload: Record<string, unknown> = {};
          try { payload = JSON.parse(String(cmd.payload || '{}')); } catch {}
          const target = payload.path === '/lucky-draw' ? '/lucky-draw' : payload.path === '/' ? '/' : '';
          if (!target) continue;

          const previouslyHandled = sessionStorage.getItem(LAST_NAV_COMMAND_KEY) === cmd.id;
          sessionStorage.setItem(LAST_NAV_COMMAND_KEY, cmd.id);

          try {
            await fetch(`/api/commands?ids=${encodeURIComponent(cmd.id)}`, {
              method: 'DELETE',
              keepalive: true,
            });
          } catch {
            // The command also self-expires server-side. Session storage keeps
            // the same navigation command from causing a reload loop.
          }

          if (!previouslyHandled && window.location.pathname !== target) {
            window.location.assign(target);
            return;
          }
        }
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          console.error('Remote display navigation sync failed:', error);
        }
      } finally {
        scheduleNext();
      }
    };

    void poll();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      controller?.abort();
    };
  }, [pathname]);

  if (isLoginPage) return children;
  if (!isReady) return <AppLoadingScreen onComplete={handleComplete} />;

  return children;
}
