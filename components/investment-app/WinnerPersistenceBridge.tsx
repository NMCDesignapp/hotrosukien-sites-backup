'use client';

import { useCallback, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { LUCKY_DRAW_WINNERS_STORAGE_KEY } from '@/lib/excel-customers';

type WinnerRecord = {
  id: string;
  customerName: string;
  advisor: string;
  prizeName: string;
  gift: string;
  drawMode?: 'customer' | 'advisor';
};

function comparable(value: string) {
  return value.trim().toLocaleLowerCase('vi').replace(/\s+/g, ' ');
}

function normalizeWinner(value: unknown, index: number): WinnerRecord | null {
  const item = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const customerName = String(item.customerName || '').trim();
  const prizeName = String(item.prizeName || '').trim();
  if (!customerName || !prizeName) return null;
  const advisor = String(item.advisor || '').trim();
  const id = String(item.id || `legacy-${index}-${customerName}-${prizeName}`);

  // Existing lucky-draw local objects do not store drawMode. In advisor mode,
  // the winner id and advisor are both the advisor name, so infer it without
  // touching the draw algorithm. DB rows carry drawMode explicitly afterwards.
  const inferredAdvisorMode = Boolean(
    advisor &&
    comparable(id) === comparable(advisor) &&
    comparable(customerName) === comparable(advisor),
  );

  return {
    id,
    customerName,
    advisor,
    prizeName,
    gift: String(item.gift || '').trim(),
    drawMode: item.drawMode === 'advisor' || inferredAdvisorMode ? 'advisor' : 'customer',
  };
}

function readLocalWinners() {
  try {
    const raw = window.localStorage.getItem(LUCKY_DRAW_WINNERS_STORAGE_KEY);
    if (!raw) return [] as WinnerRecord[];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [] as WinnerRecord[];
    return parsed.map(normalizeWinner).filter((item): item is WinnerRecord => Boolean(item));
  } catch {
    return [] as WinnerRecord[];
  }
}

function writeLocalWinners(winners: WinnerRecord[]) {
  try {
    window.localStorage.setItem(LUCKY_DRAW_WINNERS_STORAGE_KEY, JSON.stringify(winners));
  } catch {
    // Cache failure must never interrupt the event.
  }
}

function signature(winners: WinnerRecord[]) {
  return JSON.stringify(winners.map((winner) => [
    winner.id,
    winner.customerName,
    winner.advisor,
    winner.prizeName,
    winner.gift,
    winner.drawMode || 'customer',
  ]));
}

export function WinnerPersistenceBridge() {
  const pathname = usePathname();
  const serverRef = useRef<WinnerRecord[]>([]);
  const lastLocalSignatureRef = useRef('');
  const syncingRef = useRef(false);

  const fetchServer = useCallback(async () => {
    const response = await fetch('/api/lucky-draw-winners', { cache: 'no-store' });
    const data = await response.json<any>();
    if (!response.ok || !data?.success) throw new Error(data?.error || 'Winner DB unavailable');
    const winners: WinnerRecord[] = Array.isArray(data.winners)
      ? data.winners.map(normalizeWinner).filter((item: WinnerRecord | null): item is WinnerRecord => Boolean(item))
      : [];
    serverRef.current = winners;
    return winners;
  }, []);

  useEffect(() => {
    if (pathname !== '/' && pathname !== '/lucky-draw') return;
    let stopped = false;
    let localTimer: number | null = null;
    let serverTimer: number | null = null;

    const syncServerToCache = async () => {
      if (stopped) return;
      try {
        const server = await fetchServer();
        if (stopped) return;
        const local = readLocalWinners();

        if (pathname === '/') {
          if (signature(local) !== signature(server)) writeLocalWinners(server);
          lastLocalSignatureRef.current = signature(server);
          return;
        }

        const localWasJustCleared = local.length === 0 &&
          lastLocalSignatureRef.current !== '' &&
          lastLocalSignatureRef.current !== '[]';
        if (localWasJustCleared) {
          // Let the faster local watcher propagate the intentional Reset to DB;
          // do not resurrect winners from the server in this race window.
          return;
        }

        // Lucky Draw: when DB has history but local cache is gone, hydrate the
        // cache and reload once so the existing draw screen restores the same list.
        if (server.length > 0 && local.length === 0) {
          writeLocalWinners(server);
          const reloadKey = `winner-db-reload:${signature(server)}`;
          if (!window.sessionStorage.getItem(reloadKey)) {
            window.sessionStorage.setItem(reloadKey, '1');
            window.location.reload();
            return;
          }
        }

        const serverMap = new Map(server.map((winner) => [winner.id, winner]));
        const merged = [...server];
        for (const winner of local) {
          if (!serverMap.has(winner.id)) merged.push(winner);
        }
        if (signature(local) !== signature(merged)) writeLocalWinners(merged);
        lastLocalSignatureRef.current = signature(merged);
        serverRef.current = merged;

        // A local winner not yet in DB is persisted without changing draw logic.
        for (const winner of merged) {
          const current = serverMap.get(winner.id);
          if (current && signature([current]) === signature([winner])) continue;
          await fetch('/api/lucky-draw-winners', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(winner),
          });
        }
      } catch (error) {
        console.error('Winner DB sync failed:', error);
      }
    };

    const syncLocalToServer = async () => {
      if (stopped || pathname !== '/lucky-draw' || syncingRef.current) return;
      const local = readLocalWinners();
      const nextSignature = signature(local);
      if (nextSignature === lastLocalSignatureRef.current) return;
      syncingRef.current = true;
      try {
        const previousLocalHadWinners = lastLocalSignatureRef.current !== '' && lastLocalSignatureRef.current !== '[]';
        if (local.length === 0 && previousLocalHadWinners) {
          const response = await fetch('/api/lucky-draw-winners', { method: 'DELETE' });
          if (!response.ok) throw new Error('Không thể đặt lại winner DB');
          serverRef.current = [];
          lastLocalSignatureRef.current = '[]';
          return;
        }

        const serverMap = new Map(serverRef.current.map((winner) => [winner.id, winner]));
        for (const winner of local) {
          const current = serverMap.get(winner.id);
          if (current && signature([current]) === signature([winner])) continue;
          const response = await fetch('/api/lucky-draw-winners', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(winner),
          });
          if (!response.ok) throw new Error('Không lưu được người trúng');
        }
        serverRef.current = local;
        lastLocalSignatureRef.current = nextSignature;
      } catch (error) {
        console.error('Winner local sync failed:', error);
      } finally {
        syncingRef.current = false;
      }
    };

    void syncServerToCache();
    localTimer = window.setInterval(() => void syncLocalToServer(), 650);
    serverTimer = window.setInterval(() => void syncServerToCache(), 3500);

    return () => {
      stopped = true;
      if (localTimer) window.clearInterval(localTimer);
      if (serverTimer) window.clearInterval(serverTimer);
    };
  }, [pathname, fetchServer]);

  return null;
}
