'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const SURFACE_CLASSES = [
  'hnkh-surface-page',
  'hnkh-surface-header',
  'hnkh-surface-summary-grid',
  'hnkh-surface-summary-card',
  'hnkh-surface-filter',
] as const;

const CUSTOMER_SEARCH_PLACEHOLDER = 'Tìm tên, TVV...';

function clearSurfaceClasses() {
  for (const className of SURFACE_CLASSES) {
    document.querySelectorAll(`.${className}`).forEach((element) => {
      element.classList.remove(className);
    });
  }
}

function findDirectChild(root: HTMLElement, descendant: HTMLElement | null) {
  if (!descendant) return null;
  let current: HTMLElement | null = descendant;
  while (current && current.parentElement !== root) {
    current = current.parentElement;
  }
  return current?.parentElement === root ? current : null;
}

function looksLikeCustomerTable(table: HTMLTableElement) {
  const headers = Array.from(table.querySelectorAll<HTMLElement>('thead th'))
    .map((cell) => cell.textContent?.trim().toLocaleLowerCase('vi') || '')
    .join(' | ');

  return (
    headers.includes('khách hàng') &&
    headers.includes('tvv') &&
    (headers.includes('phí đăng ký') || headers.includes('quà tặng') || headers.includes('ghi chú'))
  );
}

function findCustomerTable() {
  const tables = Array.from(document.querySelectorAll<HTMLTableElement>('table'));
  const semanticMatch = tables.find(looksLikeCustomerTable);
  if (semanticMatch) return semanticMatch;

  const customerSearch = document.querySelector<HTMLInputElement>(
    `input[placeholder="${CUSTOMER_SEARCH_PLACEHOLDER}"]`,
  );
  if (!customerSearch) return undefined;

  let current: HTMLElement | null = customerSearch.parentElement;
  while (current && current !== document.body) {
    const table = current.querySelector<HTMLTableElement>('table');
    if (table) return table;
    current = current.parentElement;
  }

  return undefined;
}

function findCustomerPageRoot(table: HTMLTableElement) {
  let current: HTMLElement | null = table.parentElement;
  while (current && current !== document.body) {
    const hasCustomerSearch = Boolean(
      current.querySelector(`input[placeholder="${CUSTOMER_SEARCH_PLACEHOLDER}"]`),
    );
    const hasTitle = Boolean(current.querySelector('h1'));

    if (hasCustomerSearch && hasTitle) return current;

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

function findLabel(root: HTMLElement, text: string) {
  return Array.from(root.querySelectorAll<HTMLElement>('span, div, p')).find(
    (element) => element.textContent?.trim() === text,
  );
}

export function CustomerSurfaceTheme() {
  const pathname = usePathname();

  useEffect(() => {
    clearSurfaceClasses();
    if (pathname !== '/') return;

    const applyTheme = () => {
      if (document.querySelector('[data-gold-customer-display]')) return;
      clearSurfaceClasses();

      const customerTable = findCustomerTable();
      if (!customerTable) return;

      const root = findCustomerPageRoot(customerTable);
      if (!root) return;

      root.classList.add('hnkh-surface-page');

      const title = root.querySelector<HTMLElement>('h1');
      const header = title?.closest<HTMLElement>('.rounded-b-2xl') || findDirectChild(root, title);
      header?.classList.add('hnkh-surface-header');

      const totalKhLabel = findLabel(root, 'Tổng KH');
      const summaryCard = totalKhLabel?.closest<HTMLElement>('.metallic-grain');
      const summaryGrid = summaryCard?.parentElement;
      if (summaryGrid) {
        summaryGrid.classList.add('hnkh-surface-summary-grid');
        Array.from(summaryGrid.children).forEach((card) => {
          if (card instanceof HTMLElement) card.classList.add('hnkh-surface-summary-card');
        });
      }

      const customerSearch = root.querySelector<HTMLInputElement>(
        `input[placeholder="${CUSTOMER_SEARCH_PLACEHOLDER}"]`,
      );
      const filterBar = findDirectChild(root, customerSearch);
      filterBar?.classList.add('hnkh-surface-filter');
    };

    applyTheme();

    const observer = new MutationObserver(applyTheme);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      clearSurfaceClasses();
    };
  }, [pathname]);

  if (pathname !== '/') return null;

  return (
    <style>{`
      .hnkh-surface-page {
        background-color: #080a0d !important;
        background-image:
          linear-gradient(180deg, rgba(0, 0, 0, 0.12), rgba(0, 0, 0, 0.30)),
          radial-gradient(ellipse at 28% 72%, rgba(63, 67, 72, 0.18), transparent 42%),
          url('/images/hnkh-dark-geometric.svg') !important;
        background-repeat: no-repeat, no-repeat, repeat !important;
        background-size: cover, cover, 597px 241px !important;
        background-position: center, center, top center !important;
        box-shadow:
          inset 0 0 180px rgba(0, 0, 0, 0.30),
          inset 0 0 0 1px rgba(218, 170, 70, 0.045) !important;
      }

      .hnkh-surface-header,
      .hnkh-surface-filter {
        background-color: #0a0c0f !important;
        background-image:
          linear-gradient(180deg, rgba(0, 0, 0, 0.10), rgba(0, 0, 0, 0.30)),
          url('/images/hnkh-dark-geometric.svg') !important;
        background-repeat: no-repeat, repeat !important;
        background-position: center, center !important;
        background-size: cover, 597px 241px !important;
        background-blend-mode: normal, normal !important;
      }

      .hnkh-surface-header {
        background-color: #121a22 !important;
        background-image:
          linear-gradient(180deg, rgba(36, 48, 60, 0.34), rgba(14, 21, 28, 0.50)),
          url('/images/hnkh-dark-geometric.svg') !important;
        border-bottom-color: rgba(245, 216, 112, 0.80) !important;
        box-shadow:
          0 9px 26px rgba(0, 0, 0, 0.32),
          inset 0 -1px 0 rgba(255, 240, 180, 0.13),
          inset 0 1px 0 rgba(255, 255, 255, 0.05) !important;
      }

      @media (min-width: 768px) {
        .hnkh-surface-header img[src='/logo.png'] {
          height: 50px !important;
          width: auto !important;
        }

        .hnkh-surface-header h1 {
          font-size: clamp(1.2rem, 2.25vw, 2.05rem) !important;
          line-height: 1.05 !important;
          letter-spacing: 0.02em !important;
        }
      }

      .hnkh-surface-summary-grid {
        isolation: isolate;
      }

      .hnkh-surface-summary-card {
        background-color: #171e25 !important;
        background-image: linear-gradient(155deg, #242c34 0%, #151d25 58%, #10161c 100%) !important;
        background-repeat: no-repeat !important;
        background-position: center !important;
        background-size: cover !important;
        border-color: rgba(224, 177, 77, 0.84) !important;
        box-shadow:
          0 6px 0 rgba(5, 6, 8, 0.64),
          0 12px 28px rgba(0, 0, 0, 0.34),
          0 0 22px rgba(218, 170, 70, 0.10),
          inset 0 1px 0 rgba(255, 255, 255, 0.07),
          inset 0 -2px 4px rgba(0, 0, 0, 0.28) !important;
      }

      .hnkh-surface-summary-card::after {
        content: '';
        position: absolute;
        inset: 0;
        pointer-events: none;
        background: linear-gradient(115deg, rgba(255,255,255,0.035), transparent 34%, rgba(0,0,0,0.11));
      }

      .hnkh-surface-summary-card .font-black {
        text-shadow: 0 2px 8px rgba(0,0,0,0.55), 0 0 18px rgba(255,255,255,0.06) !important;
      }

      .hnkh-surface-summary-card:nth-child(1) .font-black {
        color: #f8fafc !important;
      }

      .hnkh-surface-summary-card:nth-child(2) .font-black {
        color: #43ef9a !important;
      }

      .hnkh-surface-summary-card:nth-child(3) .font-black {
        color: #7dd3fc !important;
      }

      .hnkh-surface-filter {
        border-top: 1px solid rgba(245, 216, 112, 0.56) !important;
        box-shadow:
          0 -8px 24px rgba(0, 0, 0, 0.34),
          inset 0 1px 0 rgba(255, 240, 180, 0.07) !important;
      }

      .hnkh-surface-filter input,
      .hnkh-surface-filter select,
      .hnkh-surface-filter button {
        backdrop-filter: blur(2px) saturate(104%);
      }

      @media (max-width: 767px) {
        /* Mobile: nền xám xanh sáng hơn nhẹ, pattern nhỏ và rõ vừa đủ nhưng không có tile seam. */
        .event-luxury-main.hnkh-surface-page,
        .hnkh-surface-page {
          background-color: #0b1016 !important;
          background-image:
            radial-gradient(ellipse at 24% 18%, rgba(82, 102, 120, 0.16), transparent 36%),
            radial-gradient(ellipse at 78% 74%, rgba(55, 72, 88, 0.12), transparent 42%),
            repeating-linear-gradient(45deg, transparent 0 28px, rgba(118, 127, 138, 0.12) 29px 30px, transparent 31px 58px),
            repeating-linear-gradient(135deg, transparent 0 28px, rgba(105, 114, 126, 0.105) 29px 30px, transparent 31px 58px),
            repeating-linear-gradient(45deg, transparent 0 13px, rgba(122, 132, 143, 0.045) 14px 15px, transparent 16px 29px),
            linear-gradient(180deg, #0d131a 0%, #0a0f15 52%, #080c11 100%) !important;
          background-repeat: no-repeat !important;
          background-size: cover !important;
          background-position: center !important;
          box-shadow:
            inset 0 0 120px rgba(0, 0, 0, 0.20),
            inset 0 0 0 1px rgba(218, 170, 70, 0.035) !important;
        }

        .hnkh-surface-header,
        .hnkh-surface-filter {
          background-size: cover, 430px 174px !important;
        }
      }
    `}</style>
  );
}

