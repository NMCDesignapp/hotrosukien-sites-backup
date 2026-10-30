'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

function clearThemeClasses() {
  document
    .querySelectorAll('.event-luxury-page, .event-luxury-main, .event-luxury-remote, .event-luxury-table-shell, .event-luxury-table')
    .forEach((element) => {
      element.classList.remove(
        'event-luxury-page',
        'event-luxury-main',
        'event-luxury-remote',
        'event-luxury-table-shell',
        'event-luxury-table',
      );
    });
}

function findTopLevelPageRoot() {
  return Array.from(document.body.children).find(
    (element): element is HTMLDivElement =>
      element instanceof HTMLDivElement && element.classList.contains('min-h-screen'),
  );
}

export function EventLuxuryTheme() {
  const pathname = usePathname();

  useEffect(() => {
    const isMain = pathname === '/';
    const isRemote = pathname === '/remote';

    clearThemeClasses();
    delete document.body.dataset.eventLuxuryTheme;

    if (!isMain) return;

    document.body.dataset.eventLuxuryTheme = isMain ? 'main' : 'remote';

    const applyTheme = () => {
      if (document.querySelector('[data-gold-customer-display]')) return;
      const root = findTopLevelPageRoot();
      if (!root) return;

      root.classList.add('event-luxury-page', isMain ? 'event-luxury-main' : 'event-luxury-remote');

      if (isMain) {
        const table = root.querySelector<HTMLTableElement>('table');
        if (table) {
          table.classList.add('event-luxury-table');
          table.parentElement?.classList.add('event-luxury-table-shell');
        }
      }
    };

    applyTheme();
    const observer = new MutationObserver(applyTheme);
    observer.observe(document.body, { childList: true });

    return () => {
      observer.disconnect();
      clearThemeClasses();
      delete document.body.dataset.eventLuxuryTheme;
    };
  }, [pathname]);

  if (pathname !== '/' && pathname !== '/remote') return null;

  return (
    <style>{`
      body[data-event-luxury-theme] {
        background: #06152f;
      }

      .event-luxury-page {
        position: relative !important;
        isolation: isolate;
        background-color: #071a38 !important;
        background-image:
          radial-gradient(ellipse at 50% 28%, rgba(41, 103, 170, 0.20), transparent 46%),
          linear-gradient(180deg, rgba(2, 11, 31, 0.08), rgba(2, 10, 27, 0.30)),
          url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 900' preserveAspectRatio='xMidYMid slice'%3E%3Cg stroke='%23578ac0' stroke-opacity='.13' stroke-width='1'%3E%3Cpolygon points='0,0 235,0 330,145 0,285' fill='%23071d42'/%3E%3Cpolygon points='235,0 485,0 560,185 330,145' fill='%230d2d5c'/%3E%3Cpolygon points='485,0 735,0 650,225 560,185' fill='%23113a70'/%3E%3Cpolygon points='735,0 1010,0 900,245 650,225' fill='%23092350'/%3E%3Cpolygon points='1010,0 1275,0 1170,190 900,245' fill='%23113b70'/%3E%3Cpolygon points='1275,0 1600,0 1600,260 1405,315 1170,190' fill='%230a2857'/%3E%3Cpolygon points='0,285 330,145 430,365 125,525 0,450' fill='%23092551'/%3E%3Cpolygon points='330,145 560,185 690,410 430,365' fill='%23134378'/%3E%3Cpolygon points='560,185 650,225 900,245 825,455 690,410' fill='%23184f86'/%3E%3Cpolygon points='900,245 1170,190 1105,485 825,455' fill='%230d3568'/%3E%3Cpolygon points='1170,190 1405,315 1335,540 1105,485' fill='%23103b70'/%3E%3Cpolygon points='1405,315 1600,260 1600,545 1335,540' fill='%2307204a'/%3E%3Cpolygon points='0,450 125,525 275,720 0,710' fill='%23061c42'/%3E%3Cpolygon points='125,525 430,365 535,675 275,720' fill='%230d3265'/%3E%3Cpolygon points='430,365 690,410 735,705 535,675' fill='%23134378'/%3E%3Cpolygon points='690,410 825,455 1105,485 1015,700 735,705' fill='%230b2b5c'/%3E%3Cpolygon points='1105,485 1335,540 1415,735 1015,700' fill='%23113d72'/%3E%3Cpolygon points='1335,540 1600,545 1600,735 1415,735' fill='%230a2857'/%3E%3Cpolygon points='0,710 275,720 430,900 0,900' fill='%23051a3d'/%3E%3Cpolygon points='275,720 535,675 690,900 430,900' fill='%230a2858'/%3E%3Cpolygon points='535,675 735,705 860,900 690,900' fill='%23113b70'/%3E%3Cpolygon points='735,705 1015,700 1135,900 860,900' fill='%23164a80'/%3E%3Cpolygon points='1015,700 1415,735 1450,900 1135,900' fill='%230d3265'/%3E%3Cpolygon points='1415,735 1600,735 1600,900 1450,900' fill='%23061c42'/%3E%3C/g%3E%3C/svg%3E"),
          linear-gradient(135deg, #06152f 0%, #0b2a55 43%, #0d3567 66%, #071b3d 100%) !important;
        background-position: center !important;
        background-repeat: no-repeat !important;
        background-size: cover, cover, cover, cover !important;
        box-shadow: inset 0 0 190px rgba(0, 5, 20, 0.42) !important;
      }

      .event-luxury-page::before {
        content: '';
        position: fixed;
        inset: 0;
        z-index: 0;
        pointer-events: none;
        background:
          radial-gradient(ellipse at 48% 8%, rgba(87, 138, 192, 0.10), transparent 32%),
          linear-gradient(90deg, rgba(1, 8, 25, 0.24), transparent 15%, transparent 85%, rgba(1, 8, 25, 0.28));
      }

      .event-luxury-page > * {
        position: relative;
        z-index: 1;
      }

      .event-luxury-table-shell {
        background: linear-gradient(155deg, rgba(5, 18, 42, 0.985), rgba(1, 8, 24, 0.995)) !important;
        border-color: rgba(218, 170, 70, 0.92) !important;
      }

      .event-luxury-table thead tr {
        background: linear-gradient(180deg, rgba(16, 46, 88, 0.995), rgba(4, 20, 49, 0.995)) !important;
      }

      .event-luxury-table th {
        color: #f7d978 !important;
        border-right-color: rgba(224, 177, 77, 0.64) !important;
        border-bottom-color: rgba(238, 194, 96, 0.94) !important;
      }

      .event-luxury-table td {
        border-right-color: rgba(218, 170, 70, 0.44) !important;
        border-bottom-color: rgba(218, 170, 70, 0.36) !important;
      }

      .event-luxury-table tbody {
        background: rgba(1, 8, 23, 0.66) !important;
      }

      .event-luxury-table tbody tr:nth-child(odd) {
        background: rgba(7, 28, 59, 0.78) !important;
      }

      .event-luxury-table tbody tr:nth-child(even) {
        background: rgba(3, 17, 39, 0.84) !important;
      }

      .event-luxury-table tbody tr:hover {
        background: rgba(15, 49, 88, 0.90) !important;
      }

      .event-luxury-remote > div:not([class*='fixed']) {
        backdrop-filter: saturate(108%);
      }

      @media (max-width: 767px) {
        .event-luxury-page {
          background-size: auto 100%, auto 100%, auto 100%, auto 100% !important;
        }
      }
    `}</style>
  );
}


