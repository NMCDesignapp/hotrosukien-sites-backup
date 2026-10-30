'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const CLASSES = [
  'recruitment-surface-page',
  'recruitment-surface-header',
  'recruitment-surface-summary-grid',
  'recruitment-surface-summary-card',
  'recruitment-surface-filter',
  'recruitment-surface-table',
  'recruitment-surface-table-shell',
] as const;

function clearClasses() {
  for (const className of CLASSES) {
    document.querySelectorAll(`.${className}`).forEach((element) => {
      element.classList.remove(className);
    });
  }
}

function normalize(value: string | null | undefined) {
  return (value || '').trim().toLocaleLowerCase('vi');
}

function looksLikeRecruitmentTable(table: HTMLTableElement) {
  const headers = Array.from(table.querySelectorAll<HTMLElement>('thead th'))
    .map((cell) => normalize(cell.textContent))
    .join(' | ');

  return (
    headers.includes('ứng viên') &&
    headers.includes('cql') &&
    headers.includes('ghi chú')
  );
}

function findRecruitmentTable() {
  return Array.from(document.querySelectorAll<HTMLTableElement>('table')).find(looksLikeRecruitmentTable);
}

function findPageRoot(table: HTMLTableElement) {
  let current: HTMLElement | null = table.parentElement;
  while (current && current !== document.body) {
    const title = current.querySelector<HTMLElement>('h1');
    if (normalize(title?.textContent).includes('sự kiện tuyển dụng')) return current;

    if (
      current.classList.contains('h-[100dvh]') ||
      current.classList.contains('h-screen') ||
      current.classList.contains('md:h-screen') ||
      current.classList.contains('min-h-screen')
    ) {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

function findDirectChild(root: HTMLElement, descendant: HTMLElement | null) {
  if (!descendant) return null;
  let current: HTMLElement | null = descendant;
  while (current && current.parentElement !== root) {
    current = current.parentElement;
  }
  return current?.parentElement === root ? current : null;
}

function findExactText(root: HTMLElement, text: string) {
  return Array.from(root.querySelectorAll<HTMLElement>('span, div, p')).find(
    (element) => element.textContent?.trim() === text,
  );
}

export function RecruitmentSurfaceTheme() {
  const pathname = usePathname();

  useEffect(() => {
    clearClasses();
    if (pathname !== '/') return;

    const applyTheme = () => {
      clearClasses();

      const table = findRecruitmentTable();
      if (!table) return;

      const root = findPageRoot(table);
      if (!root) return;

      root.classList.add('recruitment-surface-page');

      const title = root.querySelector<HTMLElement>('h1');
      const header = title?.closest<HTMLElement>('.rounded-b-2xl') || findDirectChild(root, title);
      header?.classList.add('recruitment-surface-header');

      const summaryLabel = findExactText(root, 'Ứng viên');
      const summaryCard = summaryLabel?.closest<HTMLElement>('.metallic-grain');
      const summaryGrid = summaryCard?.parentElement;
      if (summaryGrid) {
        summaryGrid.classList.add('recruitment-surface-summary-grid');
        Array.from(summaryGrid.children).forEach((card) => {
          if (card instanceof HTMLElement) card.classList.add('recruitment-surface-summary-card');
        });
      }

      const searchInput = root.querySelector<HTMLInputElement>('input[placeholder*="Tìm"]');
      const filterBar = findDirectChild(root, searchInput);
      filterBar?.classList.add('recruitment-surface-filter');

      table.classList.add('recruitment-surface-table');
      table.parentElement?.classList.add('recruitment-surface-table-shell');
    };

    applyTheme();
    const observer = new MutationObserver(applyTheme);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      clearClasses();
    };
  }, [pathname]);

  if (pathname !== '/') return null;

  return (
    <style>{`
      /* Tuyển dụng: cùng ngôn ngữ HNKH, nhưng xám nghiêng xanh nhẹ hơn. */
      .recruitment-surface-page {
        background-color: #151d24 !important;
        background-image:
          linear-gradient(180deg, rgba(21, 29, 36, 0.82), rgba(12, 18, 24, 0.90)),
          radial-gradient(ellipse at 26% 8%, rgba(88, 118, 139, 0.20), transparent 42%),
          url('/images/hnkh-dark-geometric.svg') !important;
        background-repeat: no-repeat, no-repeat, repeat !important;
        background-size: cover, cover, 597px 241px !important;
        background-position: center, center, top center !important;
        box-shadow:
          inset 0 0 170px rgba(3, 8, 13, 0.34),
          inset 0 0 0 1px rgba(218, 170, 70, 0.045) !important;
      }

      .recruitment-surface-header,
      .recruitment-surface-filter {
        background-color: #202c35 !important;
        background-image:
          linear-gradient(180deg, rgba(50, 67, 79, 0.72), rgba(24, 34, 42, 0.90)),
          url('/images/hnkh-dark-geometric.svg') !important;
        background-repeat: no-repeat, repeat !important;
        background-position: center, center !important;
        background-size: cover, 597px 241px !important;
      }

      .recruitment-surface-header {
        border-bottom-color: rgba(245, 216, 112, 0.82) !important;
        box-shadow:
          0 9px 26px rgba(0, 0, 0, 0.30),
          inset 0 -1px 0 rgba(255, 240, 180, 0.14),
          inset 0 1px 0 rgba(255, 255, 255, 0.055) !important;
      }

      .recruitment-surface-summary-grid {
        isolation: isolate;
      }

      .recruitment-surface-summary-card {
        background-color: #2b3944 !important;
        background-image: linear-gradient(155deg, #354651 0%, #293741 56%, #202c35 100%) !important;
        border-color: rgba(224, 177, 77, 0.84) !important;
        box-shadow:
          0 6px 0 rgba(7, 12, 17, 0.54),
          0 12px 28px rgba(0, 0, 0, 0.30),
          0 0 22px rgba(218, 170, 70, 0.10),
          inset 0 1px 0 rgba(255, 255, 255, 0.065),
          inset 0 -2px 4px rgba(0, 0, 0, 0.24) !important;
      }

      .recruitment-surface-table-shell {
        background: linear-gradient(155deg, #344550 0%, #283741 48%, #1f2c35 100%) !important;
        border-color: rgba(222, 176, 77, 0.94) !important;
        box-shadow:
          0 7px 0 rgba(4, 10, 15, 0.62),
          0 20px 42px rgba(0, 0, 0, 0.48),
          0 0 28px rgba(218, 170, 70, 0.11),
          inset 0 1px 0 rgba(255, 239, 176, 0.055) !important;
      }

      .recruitment-surface-table thead tr {
        background: linear-gradient(180deg, #334957 0%, #263946 100%) !important;
        box-shadow:
          0 4px 12px rgba(0, 0, 0, 0.42),
          inset 0 1px 0 rgba(255, 238, 175, 0.055) !important;
      }

      .recruitment-surface-table th {
        color: #f7d978 !important;
        border-right-color: rgba(224, 177, 77, 0.62) !important;
        border-bottom-color: rgba(238, 194, 96, 0.92) !important;
      }

      .recruitment-surface-table td {
        border-right-color: rgba(218, 170, 70, 0.42) !important;
        border-bottom-color: rgba(218, 170, 70, 0.34) !important;
      }

      .recruitment-surface-table tbody {
        background: #202b33 !important;
      }

      .recruitment-surface-table tbody tr:nth-child(odd) {
        background: rgba(49, 65, 76, 0.97) !important;
      }

      .recruitment-surface-table tbody tr:nth-child(even) {
        background: rgba(39, 53, 63, 0.98) !important;
      }

      .recruitment-surface-table tbody tr:hover {
        background: rgba(58, 76, 88, 0.98) !important;
      }

      .recruitment-surface-filter {
        border-top: 1px solid rgba(245, 216, 112, 0.52) !important;
        box-shadow:
          0 -8px 24px rgba(0, 0, 0, 0.28),
          inset 0 1px 0 rgba(255, 240, 180, 0.075) !important;
      }

      @media (max-width: 767px) {
        .recruitment-surface-page {
          background-size: cover, cover, 430px 174px !important;
        }

        .recruitment-surface-header,
        .recruitment-surface-filter {
          background-size: cover, 430px 174px !important;
        }
      }
    `}</style>
  );
}
