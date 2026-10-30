'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribeCommands } from '@/lib/command-feed';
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

    return subscribeCommands(async (data) => {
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
    });
  }, [pathname]);

  // Remote owns its lightweight loading/error state; avoid preloading all
  // projector datasets and blocking the controller behind the splash screen.
  if (isLoginPage || pathname === '/remote') return children;
  if (!isReady) return <AppLoadingScreen onComplete={handleComplete} />;

  return children;
}
