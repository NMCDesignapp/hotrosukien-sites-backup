'use client';

import { useEffect } from 'react';

interface GiftTier {
  minFee: number;
  maxFee: number;
  giftValue: number;
}

const STATUS_LABELS = ['Đã nhận', 'Chưa nhận', 'Không nhận'];
const DUPLICATE_STATUS_LABELS = ['Đã', 'Chưa', 'Không'];
let giftTiers: GiftTier[] = [];

function directButtonLabels(element: Element): string[] {
  return Array.from(element.children)
    .filter((child): child is HTMLButtonElement => child instanceof HTMLButtonElement)
    .map((button) => (button.textContent || '').replace(/\s+/g, ' ').trim());
}

function parseFee(text: string): number | null {
  const normalized = text.replace(/[^0-9.,-]/g, '').replace(',', '.');
  const value = Number.parseFloat(normalized);
  return Number.isFinite(value) ? value : null;
}

function findGiftValue(fee: number): number | null {
  const tier = giftTiers.find((item) => fee >= item.minFee && fee <= item.maxFee);
  return tier ? Number(tier.giftValue) || 0 : null;
}

function formatVND(value: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(value)}₫`;
}

function applyRemoteCustomerCardLayout(): void {
  if (window.location.pathname !== '/remote' || document.querySelector('[data-remote-silver]')) return;

  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('button'));
  const receivedButtons = buttons.filter(
    (button) => (button.textContent || '').replace(/\s+/g, ' ').trim() === 'Đã nhận',
  );

  for (const receivedButton of receivedButtons) {
    const statusGroup = receivedButton.parentElement;
    if (!statusGroup) continue;

    const labels = directButtonLabels(statusGroup);
    if (!STATUS_LABELS.every((label) => labels.includes(label))) continue;

    const actions = statusGroup.parentElement;
    const layout = actions?.parentElement;
    const card = layout?.parentElement;
    const identity = layout?.firstElementChild as HTMLElement | null;
    const editActions = statusGroup.nextElementSibling as HTMLElement | null;

    if (!actions || !layout || !card || !identity || !editActions) continue;

    card.classList.add('remote-customer-card');
    layout.classList.add('remote-customer-card__layout');
    identity.classList.add('remote-customer-card__identity');
    actions.classList.add('remote-customer-card__actions');
    statusGroup.classList.add('remote-customer-card__statuses');
    editActions.classList.add('remote-customer-card__edit-actions');

    const nameRow = identity.firstElementChild as HTMLElement | null;
    const advisor = Array.from(identity.children).find(
      (child): child is HTMLParagraphElement => child instanceof HTMLParagraphElement,
    );
    const giftRow = identity.lastElementChild as HTMLElement | null;

    nameRow?.classList.add('remote-customer-card__name-row');
    advisor?.classList.add('remote-customer-card__advisor');

    if (giftRow && giftRow !== nameRow && giftRow !== advisor) {
      giftRow.classList.add('remote-customer-card__gift-row');

      const giftRowChildren = Array.from(giftRow.children).filter(
        (child): child is HTMLElement => child instanceof HTMLElement,
      );
      const investmentFeeBadge = giftRowChildren.at(0) || null;
      let duplicateStatus: HTMLElement | null = null;

      for (const child of giftRowChildren) {
        const text = (child.textContent || '').replace(/\s+/g, ' ').trim();
        if (DUPLICATE_STATUS_LABELS.includes(text)) {
          child.classList.add('remote-customer-card__duplicate-status');
          duplicateStatus = child;
        }
      }

      if (investmentFeeBadge && giftTiers.length > 0) {
        const fee = parseFee(investmentFeeBadge.textContent || '');
        const giftValue = fee === null ? null : findGiftValue(fee);
        if (giftValue !== null) {
          investmentFeeBadge.classList.add('remote-customer-card__investment-fee');

          let giftValueBadge = giftRow.querySelector<HTMLElement>(
            ':scope > .remote-customer-card__gift-value',
          );
          if (!giftValueBadge) {
            giftValueBadge = document.createElement('span');
            giftValueBadge.className = 'remote-customer-card__gift-value';
            giftRow.insertBefore(giftValueBadge, duplicateStatus);
          }
          giftValueBadge.textContent = `Giá trị quà: ${formatVND(giftValue)}`;
        }
      }
    }

    const editButton = editActions.children.item(0);
    const deleteButton = editActions.children.item(1);
    if (editButton instanceof HTMLButtonElement && !editButton.getAttribute('aria-label')) {
      editButton.setAttribute('aria-label', 'Sửa khách hàng');
    }
    if (deleteButton instanceof HTMLButtonElement && !deleteButton.getAttribute('aria-label')) {
      deleteButton.setAttribute('aria-label', 'Xóa khách hàng');
    }
  }
}

export function RemoteCustomerCardLayout() {
  useEffect(() => {
    if (window.location.pathname !== '/remote' || document.querySelector('[data-remote-silver]')) return;

    let disposed = false;
    let frame: number | null = null;
    const scheduleApply = () => {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = null;
        applyRemoteCustomerCardLayout();
      });
    };

    const loadGiftTiers = async () => {
      try {
        const response = await fetch('/api/gift-tiers', { cache: 'no-store' });
        const data = await response.json<any>();
        if (!disposed && data?.success && Array.isArray(data.tiers)) {
          giftTiers = data.tiers;
          scheduleApply();
        }
      } catch {
        // Giữ nguyên phí đăng ký nếu không tải được khung quà; không ảnh hưởng thao tác Remote.
      }
    };

    const observer = new MutationObserver(scheduleApply);
    observer.observe(document.body, { childList: true, subtree: true });
    scheduleApply();
    void loadGiftTiers();

    return () => {
      disposed = true;
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <style jsx global>{`
      @media (max-width: 767px) {
        .remote-customer-card {
          padding: 14px !important;
          border-radius: 16px !important;
        }

        .remote-customer-card__layout {
          position: relative !important;
          display: flex !important;
          flex-direction: column !important;
          align-items: stretch !important;
          gap: 10px !important;
          width: 100% !important;
        }

        .remote-customer-card__identity {
          order: 1 !important;
          width: 100% !important;
          min-width: 0 !important;
        }

        .remote-customer-card__name-row {
          min-height: 24px !important;
          padding-right: 98px !important;
          align-items: flex-start !important;
        }

        .remote-customer-card__name-row > span {
          display: -webkit-box !important;
          overflow: hidden !important;
          max-width: 100% !important;
          white-space: normal !important;
          text-overflow: clip !important;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
          font-size: 16px !important;
          line-height: 1.25 !important;
        }

        .remote-customer-card__advisor {
          margin-top: 2px !important;
          padding-right: 98px !important;
          font-size: 12px !important;
          line-height: 1.35 !important;
        }

        .remote-customer-card__gift-row {
          display: flex !important;
          flex-wrap: wrap !important;
          align-items: stretch !important;
          gap: 8px !important;
          width: 100% !important;
          margin-top: 10px !important;
        }

        .remote-customer-card__gift-row > span:not(.remote-customer-card__duplicate-status):not(.remote-customer-card__investment-fee) {
          display: inline-flex !important;
          align-items: center !important;
          min-height: 36px !important;
          padding: 7px 10px !important;
          border-radius: 9px !important;
          font-size: 12px !important;
          line-height: 1.3 !important;
        }

        .remote-customer-card__gift-row > span:nth-child(2) {
          flex: 1 1 180px !important;
          white-space: normal !important;
          word-break: break-word !important;
        }

        .remote-customer-card__gift-value {
          flex: 0 0 auto !important;
          background: rgba(212, 168, 67, 0.12) !important;
          color: #ffe08a !important;
          font-weight: 700 !important;
          white-space: nowrap !important;
        }

        .remote-customer-card__duplicate-status,
        .remote-customer-card__investment-fee {
          display: none !important;
        }

        .remote-customer-card__actions {
          display: contents !important;
        }

        .remote-customer-card__edit-actions {
          position: absolute !important;
          top: 0 !important;
          right: 0 !important;
          z-index: 2 !important;
          display: flex !important;
          gap: 6px !important;
        }

        .remote-customer-card__edit-actions button {
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          width: 42px !important;
          height: 42px !important;
          padding: 0 !important;
          border-radius: 11px !important;
        }

        .remote-customer-card__edit-actions svg {
          width: 17px !important;
          height: 17px !important;
        }

        .remote-customer-card__statuses {
          order: 3 !important;
          display: grid !important;
          grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
          gap: 8px !important;
          width: 100% !important;
        }

        .remote-customer-card__statuses button {
          width: 100% !important;
          min-width: 0 !important;
          min-height: 42px !important;
          padding: 9px 4px !important;
          border-radius: 10px !important;
          white-space: nowrap !important;
          font-size: 12px !important;
          line-height: 1.1 !important;
        }
      }
    `}</style>
  );
}

