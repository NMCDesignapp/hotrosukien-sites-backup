'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const TABLE_CLASS = 'hnkh-dark-table';
const SHELL_CLASS = 'hnkh-dark-table-shell';
const CUSTOMER_SEARCH_PLACEHOLDER = 'Tìm tên, TVV...';

function clearClasses() {
  document.querySelectorAll(`.${TABLE_CLASS}`).forEach((element) => element.classList.remove(TABLE_CLASS));
  document.querySelectorAll(`.${SHELL_CLASS}`).forEach((element) => element.classList.remove(SHELL_CLASS));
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

function findCustomerTables() {
  const tables = Array.from(document.querySelectorAll<HTMLTableElement>('table'));
  const semanticMatches = tables.filter(looksLikeCustomerTable);
  if (semanticMatches.length > 0) return semanticMatches;

  // Fallback khi table đang trong giai đoạn render đầu tiên.
  const customerSearch = document.querySelector<HTMLInputElement>(
    `input[placeholder="${CUSTOMER_SEARCH_PLACEHOLDER}"]`,
  );
  if (!customerSearch) return [];

  let current: HTMLElement | null = customerSearch.parentElement;
  while (current && current !== document.body) {
    const nestedTables = Array.from(current.querySelectorAll<HTMLTableElement>('table'));
    if (nestedTables.length > 0) return nestedTables;
    current = current.parentElement;
  }

  return [];
}

export function CustomerTableDarkTone() {
  const pathname = usePathname();

  useEffect(() => {
    clearClasses();
    if (pathname !== '/') return;

    const apply = () => {
      if (document.querySelector('[data-gold-customer-display]')) return;
      const tables = findCustomerTables();
      for (const table of tables) {
        table.classList.add(TABLE_CLASS);
        table.parentElement?.classList.add(SHELL_CLASS);
      }
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      clearClasses();
    };
  }, [pathname]);

  if (pathname !== '/') return null;

  return (
    <style>{`
      /* HNKH only: navy blue + gold, matching the login reference. */
      .hnkh-dark-table-shell {
        background: linear-gradient(160deg, #213f72 0%, #1b3561 42%, #152c50 100%) !important;
        border-color: rgba(222, 176, 77, 0.96) !important;
        box-shadow:
          0 7px 0 rgba(0, 3, 8, 0.72),
          0 20px 42px rgba(0, 0, 0, 0.56),
          0 0 26px rgba(218, 170, 70, 0.10),
          inset 0 1px 0 rgba(255, 239, 176, 0.06) !important;
      }

      .hnkh-dark-table thead tr {
        background: linear-gradient(180deg, #213e70 0%, #182f56 100%) !important;
        box-shadow:
          0 4px 12px rgba(0, 0, 0, 0.46),
          inset 0 1px 0 rgba(255, 238, 175, 0.06) !important;
      }

      .hnkh-dark-table th {
        color: #f7d978 !important;
        border-right-color: rgba(224, 177, 77, 0.68) !important;
        border-bottom-color: rgba(238, 194, 96, 0.96) !important;
        font-size: clamp(0.80rem, 1vw, 1.08rem) !important;
        line-height: 1.15 !important;
      }

      .hnkh-dark-table td {
        border-right-color: rgba(218, 170, 70, 0.46) !important;
        border-bottom-color: rgba(218, 170, 70, 0.38) !important;
      }

      /* Cột Quà tặng: icon và tên quà cùng nằm chính giữa theo chiều dọc. */
      .hnkh-dark-table tbody td:nth-child(5) {
        vertical-align: middle !important;
      }

      .hnkh-dark-table tbody td:nth-child(5) > span {
        align-items: center !important;
      }

      .hnkh-dark-table tbody td:nth-child(5) > span > svg {
        margin-top: 0 !important;
        align-self: center !important;
      }

      .hnkh-dark-table tbody td:nth-child(5) > span > span {
        display: inline-flex !important;
        align-items: center !important;
        min-height: 1.5em;
      }

      .hnkh-dark-table tbody {
        background: #142b4f !important;
      }

      .hnkh-dark-table tbody tr:nth-child(odd) {
        background: #1d3a69 !important;
      }

      .hnkh-dark-table tbody tr:nth-child(even) {
        background: #19335d !important;
      }

      .hnkh-dark-table tbody tr:hover {
        background: #284b80 !important;
      }

      /* Remote color markers: keep the overlay deliberately soft and text-free. */
      .hnkh-dark-table tbody tr[data-mc-highlight="green"],
      .hnkh-dark-table tbody tr[data-mc-highlight="green"]:hover {
        background:
          linear-gradient(rgba(74, 222, 128, 0.14), rgba(74, 222, 128, 0.14)),
          #1b3561 !important;
      }

      .hnkh-dark-table tbody tr[data-mc-highlight="pink"],
      .hnkh-dark-table tbody tr[data-mc-highlight="pink"]:hover {
        background:
          linear-gradient(rgba(251, 113, 133, 0.13), rgba(251, 113, 133, 0.13)),
          #1b3561 !important;
      }

      .hnkh-dark-table tbody tr[data-mc-highlight="yellow"],
      .hnkh-dark-table tbody tr[data-mc-highlight="yellow"]:hover {
        background:
          linear-gradient(rgba(250, 204, 21, 0.14), rgba(250, 204, 21, 0.14)),
          #1b3561 !important;
      }
    `}</style>
  );
}

