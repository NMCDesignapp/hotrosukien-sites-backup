'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { CheckCircle2, Flag, Play, Square } from 'lucide-react';

type Lifecycle = 'IDLE' | 'LIVE' | 'ENDED';

type EventOpsStatus = {
  success?: boolean;
  lifecycle?: Lifecycle;
  startedAt?: string | null;
  endedAt?: string | null;
};

const SLOT_ID = 'remote-event-lifecycle-quickbar-slot';

function statusText(lifecycle: Lifecycle) {
  if (lifecycle === 'LIVE') return 'ĐANG DIỄN RA';
  if (lifecycle === 'ENDED') return 'ĐÃ KẾT THÚC';
  return 'CHƯA BẮT ĐẦU';
}

export function RemoteEventLifecycleQuickBar() {
  const pathname = usePathname();
  const [mount, setMount] = useState<HTMLElement | null>(null);
  const [lifecycle, setLifecycle] = useState<Lifecycle>('IDLE');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/event-operations', { cache: 'no-store' });
      const data = await response.json<any>() as EventOpsStatus;
      if (!response.ok || !data?.success) return;
      setLifecycle(data.lifecycle === 'LIVE' ? 'LIVE' : data.lifecycle === 'ENDED' ? 'ENDED' : 'IDLE');
      setError('');
    } catch {
      setError('Không đọc được trạng thái sự kiện');
    }
  }, []);

  useEffect(() => {
    if (pathname !== '/remote') return;
    void loadStatus();
    const timer = window.setInterval(() => void loadStatus(), 5000);
    return () => window.clearInterval(timer);
  }, [pathname, loadStatus]);

  useEffect(() => {
    if (pathname !== '/remote') return;
    let disposed = false;

    const ensureMount = () => {
      if (disposed) return;
      const title = Array.from(document.querySelectorAll('h1')).find((node) => node.textContent?.trim() === 'REMOTE');
      const header = title?.closest('div.sticky');
      if (!header?.parentElement) return;

      let slot = document.getElementById(SLOT_ID);
      if (!slot) {
        slot = document.createElement('div');
        slot.id = SLOT_ID;
        header.insertAdjacentElement('afterend', slot);
      }
      setMount(slot);
    };

    ensureMount();
    const observer = new MutationObserver(ensureMount);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      disposed = true;
      observer.disconnect();
      document.getElementById(SLOT_ID)?.remove();
      setMount(null);
    };
  }, [pathname]);

  const runAction = useCallback(async () => {
    const action = lifecycle === 'LIVE' ? 'end' : 'start';
    const confirmed = window.confirm(
      action === 'start'
        ? 'Bắt đầu sự kiện bây giờ? Hệ thống sẽ ghi nhận mốc bắt đầu và chuyển sang trạng thái ĐANG DIỄN RA.'
        : 'Kết thúc sự kiện bây giờ? Hệ thống sẽ tạo bản Tổng kết trong Lịch sử và KHÔNG xóa danh sách khách hiện tại.',
    );
    if (!confirmed) return;

    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/event-operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await response.json<any>() as EventOpsStatus & { error?: string };
      if (!response.ok || !data?.success) throw new Error(data?.error || 'Không thể cập nhật trạng thái sự kiện');
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái sự kiện');
    } finally {
      setBusy(false);
    }
  }, [lifecycle, loadStatus]);

  if (pathname !== '/remote' || !mount) return null;

  const live = lifecycle === 'LIVE';
  const ended = lifecycle === 'ENDED';

  return createPortal(
    <div
      className="px-3 py-2 md:px-4"
      style={{
        background: 'linear-gradient(180deg, rgba(9,24,45,.98), rgba(10,20,38,.96))',
        borderBottom: '1px solid rgba(226,185,79,.20)',
      }}
    >
      <div
        className="mx-auto flex max-w-5xl items-center gap-2 rounded-xl border px-3 py-2"
        style={{
          borderColor: live ? 'rgba(52,211,153,.30)' : ended ? 'rgba(148,163,184,.20)' : 'rgba(226,185,79,.28)',
          background: live ? 'rgba(6,78,59,.14)' : ended ? 'rgba(30,41,59,.30)' : 'rgba(120,82,16,.10)',
        }}
      >
        <div
          className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg"
          style={{
            background: live ? 'rgba(16,185,129,.16)' : ended ? 'rgba(148,163,184,.12)' : 'rgba(226,185,79,.13)',
            color: live ? '#6ee7b7' : ended ? '#cbd5e1' : '#f5d870',
          }}
        >
          {live ? <Flag className="h-4 w-4" /> : ended ? <CheckCircle2 className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-[9px] font-bold uppercase tracking-[.16em]" style={{ color: '#8299aa' }}>Trạng thái sự kiện</div>
          <div
            className="truncate text-xs font-black"
            style={{ color: live ? '#6ee7b7' : ended ? '#cbd5e1' : '#f5d870' }}
          >
            {statusText(lifecycle)}
          </div>
          {error && <div className="mt-0.5 truncate text-[9px]" style={{ color: '#fca5a5' }}>{error}</div>}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void runAction()}
          className="inline-flex min-h-9 flex-shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-[10px] font-black touch-manipulation disabled:opacity-50 md:text-xs"
          style={live
            ? { background: 'rgba(220,38,38,.16)', borderColor: 'rgba(248,113,113,.36)', color: '#fca5a5' }
            : { background: 'linear-gradient(135deg,#f6d86f,#d8a72d)', borderColor: 'rgba(255,239,174,.72)', color: '#17212a' }}
        >
          {live ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{busy ? 'Đang xử lý...' : live ? 'Kết thúc sự kiện' : 'Bắt đầu sự kiện'}</span>
        </button>
      </div>
    </div>,
    mount,
  );
}
