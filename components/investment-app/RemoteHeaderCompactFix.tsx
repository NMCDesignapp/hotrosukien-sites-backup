'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Dices, List, LoaderCircle } from 'lucide-react';
import { usePathname } from 'next/navigation';

const HEADER_CLASS = 'remote-mobile-header-compact-v2';
const NAV_SLOT_ID = 'remote-display-nav-slot';

type DisplayPath = '/' | '/lucky-draw';

export function RemoteHeaderCompactFix() {
  const pathname = usePathname();
  const [navMount, setNavMount] = useState<HTMLElement | null>(null);
  const [busyPath, setBusyPath] = useState<DisplayPath | null>(null);
  const [sentPath, setSentPath] = useState<DisplayPath | null>(null);

  const sendNavigation = useCallback(async (path: DisplayPath) => {
    setBusyPath(path);
    try {
      const response = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: 'NAVIGATE_DISPLAY', payload: { path } }),
      });
      const data = await response.json<any>().catch(() => ({}));
      if (!response.ok || !data?.success) throw new Error(data?.error || 'Không gửi được lệnh chuyển màn hình');
      setSentPath(path);
      window.setTimeout(() => setSentPath((current) => current === path ? null : current), 1400);
    } catch (error) {
      console.error('Failed to navigate presentation display:', error);
    } finally {
      setBusyPath(null);
    }
  }, []);

  useEffect(() => {
    if (pathname !== '/remote') return;

    let disposed = false;
    const applyClass = () => {
      if (disposed) return;
      const title = Array.from(document.querySelectorAll('h1')).find((node) => node.textContent?.trim() === 'REMOTE');
      const header = title?.closest('div.sticky');
      if (!header) return;
      header.classList.add(HEADER_CLASS);

      const actions = header.querySelector<HTMLElement>(':scope > div:last-child');
      if (!actions) return;

      let mount = document.getElementById(NAV_SLOT_ID);
      if (!mount) {
        mount = document.createElement('span');
        mount.id = NAV_SLOT_ID;
        mount.className = 'inline-flex flex-shrink-0 items-center gap-1';
        actions.insertBefore(mount, actions.firstChild);
      }
      setNavMount(mount);
    };

    applyClass();
    const observer = new MutationObserver(applyClass);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      disposed = true;
      observer.disconnect();
      document.querySelector(`.${HEADER_CLASS}`)?.classList.remove(HEADER_CLASS);
      document.getElementById(NAV_SLOT_ID)?.remove();
      setNavMount(null);
    };
  }, [pathname]);

  if (pathname !== '/remote') return null;

  const navControls = navMount ? createPortal(
    <>
      <button
        type="button"
        aria-label="Chuyển màn hình trình chiếu sang Danh sách"
        title="Màn hình: Danh sách"
        disabled={busyPath !== null}
        onClick={() => void sendNavigation('/')}
        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-black transition disabled:opacity-50"
        style={{
          color: sentPath === '/' ? '#d1fae5' : '#dce8ee',
          borderColor: sentPath === '/' ? 'rgba(52,211,153,.55)' : 'rgba(174,198,210,.28)',
          background: sentPath === '/' ? 'rgba(16,185,129,.16)' : 'linear-gradient(180deg,rgba(92,115,126,.28),rgba(35,53,63,.42))',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,.08),0 2px 5px rgba(0,0,0,.22)',
        }}
      >
        {busyPath === '/' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <List className="h-4 w-4" />}
        <span>Danh sách</span>
      </button>
      <button
        type="button"
        aria-label="Chuyển màn hình trình chiếu sang Quay số"
        title="Màn hình: Quay số"
        disabled={busyPath !== null}
        onClick={() => void sendNavigation('/lucky-draw')}
        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-black transition disabled:opacity-50"
        style={{
          color: sentPath === '/lucky-draw' ? '#fff2b2' : '#f3df8b',
          borderColor: sentPath === '/lucky-draw' ? 'rgba(248,211,118,.62)' : 'rgba(232,194,91,.32)',
          background: sentPath === '/lucky-draw' ? 'rgba(183,137,26,.18)' : 'linear-gradient(180deg,rgba(109,91,48,.28),rgba(54,47,31,.4))',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,.08),0 2px 5px rgba(0,0,0,.22)',
        }}
      >
        {busyPath === '/lucky-draw' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Dices className="h-4 w-4" />}
        <span>Quay số</span>
      </button>
    </>,
    navMount,
  ) : null;

  return (
    <>
      {navControls}
      <style>{`
        @media (max-width: 639px) {
          .${HEADER_CLASS} {
            padding-left: 8px !important;
            padding-right: 8px !important;
            gap: 4px !important;
          }

          .${HEADER_CLASS} > div:first-child {
            min-width: 0 !important;
            flex: 1 1 auto !important;
            gap: 6px !important;
          }

          .${HEADER_CLASS} > div:first-child > a > button {
            width: 32px !important;
            height: 32px !important;
            padding: 0 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
          }

          .${HEADER_CLASS} > div:first-child > div {
            min-width: 0 !important;
          }

          .${HEADER_CLASS} h1 {
            font-size: 16px !important;
            line-height: 1 !important;
            letter-spacing: .08em !important;
            white-space: nowrap !important;
          }

          .${HEADER_CLASS} h1 + p {
            display: none !important;
          }

          .${HEADER_CLASS} > div:last-child {
            flex: 0 0 auto !important;
            gap: 4px !important;
          }

          .${HEADER_CLASS} > div:last-child > div,
          .${HEADER_CLASS} > div:last-child > button {
            width: 32px !important;
            min-width: 32px !important;
            height: 32px !important;
            min-height: 32px !important;
            padding: 0 !important;
            border-radius: 9px !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            flex-shrink: 0 !important;
          }

          .${HEADER_CLASS} #${NAV_SLOT_ID} {
            width: auto !important;
            min-width: auto !important;
            height: 32px !important;
            display: inline-flex !important;
            align-items: center !important;
            gap: 4px !important;
            flex-shrink: 0 !important;
          }

          .${HEADER_CLASS} #${NAV_SLOT_ID} > button {
            width: 32px !important;
            min-width: 32px !important;
            height: 32px !important;
            min-height: 32px !important;
            padding: 0 !important;
            border-radius: 9px !important;
          }

          .${HEADER_CLASS} > div:last-child svg,
          .${HEADER_CLASS} #${NAV_SLOT_ID} svg {
            width: 16px !important;
            height: 16px !important;
          }

          .${HEADER_CLASS} #${NAV_SLOT_ID} > button > span {
            display: none !important;
          }

          .${HEADER_CLASS} > div:last-child > div > span {
            display: none !important;
          }

          /* The sync indicator is informational only. On phones it consumes
             one full action slot, while the manual refresh button remains
             available, so hide it to guarantee the operational controls fit. */
          .${HEADER_CLASS} > div:last-child > div {
            display: none !important;
          }
        }

        @media (max-width: 359px) {
          /* On extra-narrow phones, keep the back button and every operational
             action visible by collapsing the non-essential REMOTE label. */
          .${HEADER_CLASS} > div:first-child > div {
            display: none !important;
          }
        }
      `}</style>
    </>
  );
}
