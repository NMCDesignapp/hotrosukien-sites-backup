'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const ROOT_CLASS = 'remote-grey-surface';
const PLATE_CLASS = 'remote-metal-plate';
const BAR_CLASS = 'remote-metal-bar';

function clearClass() {
  document.querySelectorAll(`.${ROOT_CLASS}, .${PLATE_CLASS}, .${BAR_CLASS}`).forEach((element) => {
    element.classList.remove(ROOT_CLASS, PLATE_CLASS, BAR_CLASS);
  });
}

function findRemoteRoot() {
  const candidates = Array.from(document.body.querySelectorAll<HTMLElement>('div'));
  return candidates.find((element) =>
    element.classList.contains('min-h-screen') ||
    element.classList.contains('h-screen') ||
    element.classList.contains('h-[100dvh]'),
  );
}

export function RemoteSurfaceTheme() {
  const pathname = usePathname();

  useEffect(() => {
    clearClass();
    if (pathname !== '/remote') return;

    const apply = () => {
      if (document.querySelector('[data-remote-silver]')) return;
      const root = findRemoteRoot();
      if (!root) return;

      root.classList.add(ROOT_CLASS);
      Array.from(root.children).forEach((element) => {
        if (element.classList.contains('sticky') || element.classList.contains('flex-shrink-0')) {
          element.classList.add(BAR_CLASS);
        }
      });
      root.querySelectorAll<HTMLElement>('div.rounded-xl, div.rounded-2xl').forEach((element) => {
        if (element.classList.contains('border') || element.style.border) element.classList.add(PLATE_CLASS);
      });
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      clearClass();
    };
  }, [pathname]);

  if (pathname !== '/remote') return null;

  return (
    <style>{`
      body[data-event-luxury-theme='remote'] {
        background: #182028 !important;
      }

      .remote-grey-surface {
        background-color: #071018 !important;
        background-image:
          radial-gradient(circle at 50% -8%, rgba(96, 169, 193, 0.10), transparent 32%),
          linear-gradient(180deg, rgba(19, 38, 48, 0.96), rgba(13, 27, 36, 0.98) 48%, rgba(8, 19, 26, 1)),
          url('/images/hnkh-dark-geometric.svg') !important;
        background-repeat: no-repeat, no-repeat, repeat !important;
        background-size: cover, cover, 597px 241px !important;
        background-position: center, center, top center !important;
        box-shadow:
          inset 0 0 170px rgba(4, 9, 14, 0.32),
          inset 0 0 0 1px rgba(218, 170, 70, 0.04) !important;
      }

      .remote-grey-surface::before {
        background:
          radial-gradient(ellipse at 48% 8%, rgba(84, 105, 121, 0.08), transparent 34%),
          linear-gradient(90deg, rgba(8, 14, 20, 0.18), transparent 15%, transparent 85%, rgba(8, 14, 20, 0.22)) !important;
      }

      .remote-grey-surface .remote-metal-bar,
      .remote-metal-dialog,
      .remote-grey-surface .remote-metal-plate,
      .remote-metal-customer {
        position: relative;
        isolation: isolate;
        border-radius: 8px !important;
        border: 1px solid rgba(177, 211, 226, 0.24) !important;
        background-color: #293d48 !important;
        background-image:
          radial-gradient(circle at 9px 9px, #c2cdd2 0 2px, #4d6069 2.5px 4px, transparent 4.5px),
          radial-gradient(circle at calc(100% - 9px) 9px, #c2cdd2 0 2px, #4d6069 2.5px 4px, transparent 4.5px),
          radial-gradient(circle at 9px calc(100% - 9px), #9eacb3 0 2px, #40535c 2.5px 4px, transparent 4.5px),
          radial-gradient(circle at calc(100% - 9px) calc(100% - 9px), #9eacb3 0 2px, #40535c 2.5px 4px, transparent 4.5px),
          linear-gradient(112deg, rgba(255,255,255,.055), transparent 20%, transparent 67%, rgba(255,255,255,.018)),
          repeating-linear-gradient(0deg, rgba(255,255,255,.018) 0 1px, rgba(0,0,0,.018) 1px 3px),
          linear-gradient(145deg, #3b505c 0%, #293d48 49%, #1b2c36 100%) !important;
        box-shadow:
          8px 10px 22px rgba(1,7,11,.45),
          inset 0 1px 0 rgba(225,241,247,.16),
          inset 0 -7px 15px rgba(2,10,15,.28) !important;
      }

      .remote-metal-customer {
        background-image:
          radial-gradient(circle at 7px 7px, #9fadb4 0 1px, #40535d 1.5px 3px, transparent 3.5px),
          radial-gradient(circle at calc(100% - 7px) 7px, #9fadb4 0 1px, #40535d 1.5px 3px, transparent 3.5px),
          radial-gradient(circle at 7px calc(100% - 7px), #85969e 0 1px, #334750 1.5px 3px, transparent 3.5px),
          radial-gradient(circle at calc(100% - 7px) calc(100% - 7px), #85969e 0 1px, #334750 1.5px 3px, transparent 3.5px),
          linear-gradient(110deg, rgba(255,255,255,.045), transparent 26%),
          repeating-linear-gradient(0deg, rgba(255,255,255,.018) 0 1px, rgba(0,0,0,.02) 1px 3px),
          linear-gradient(145deg, #3a4d59, #22323d 66%, #192731) !important;
      }

      .remote-metal-customer > div:first-child span.truncate {
        overflow: visible !important;
        text-overflow: clip !important;
        white-space: normal !important;
        overflow-wrap: anywhere;
        line-height: 1.25;
      }

      .remote-grey-surface .remote-metal-bar {
        width: 100%;
        border-left: 0 !important;
        border-right: 0 !important;
        border-radius: 0 !important;
      }

      .remote-grey-surface .remote-metal-bar > *,
      .remote-grey-surface .remote-metal-plate > *,
      .remote-metal-dialog > *,
      .remote-metal-customer > * {
        position: relative;
        z-index: 1;
      }

      .remote-grey-surface input,
      .remote-grey-surface select {
        border-color: rgba(151, 177, 193, .34) !important;
        border-radius: 6px !important;
        background: linear-gradient(180deg, rgba(10,18,24,.78), rgba(30,43,53,.82)) !important;
        box-shadow: inset 0 2px 5px rgba(0,0,0,.5), 0 1px 0 rgba(255,255,255,.08) !important;
      }

      .remote-grey-surface button,
      .remote-metal-dialog button {
        border-radius: 6px !important;
      }

      .remote-metal-dialog {
        border-color: rgba(181, 203, 216, .50) !important;
      }

      @media (max-width: 767px) {
        .remote-grey-surface {
          background-size: cover, cover, 430px 174px !important;
        }

        .remote-metal-customer {
          grid-template-columns: minmax(0, 1fr) !important;
          align-items: stretch !important;
          row-gap: .5rem !important;
          padding: .75rem .9rem !important;
        }

        .remote-metal-customer > div + div {
          justify-self: end !important;
          width: auto !important;
          gap: .35rem !important;
        }

        .remote-metal-customer > div + div > button {
          padding: .3rem .55rem !important;
          font-size: 9px !important;
          line-height: 1rem !important;
        }
      }
    `}</style>
  );
}

