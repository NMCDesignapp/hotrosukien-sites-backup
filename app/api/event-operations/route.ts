import { archiveEvent } from '@/lib/event-archive';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureEventOpsTables } from '@/lib/event-ops-db';

type RuntimeRow = {
  lifecycle: string;
  started_at: Date | null;
  ended_at: Date | null;
  start_snapshot_json: string;
  last_summary_json: string;
  updated_at: Date;
};

type HeartbeatRow = { surface: string; last_seen: Date };
type WinnerCountRow = { count: bigint };
type WinnerRow = {
  id: string;
  customer_name: string;
  advisor: string;
  prize_name: string;
  gift: string;
  draw_mode: string;
  created_at: Date;
};

function safeJson(value: string) {
  try { return JSON.parse(value || '{}'); } catch { return {}; }
}

async function readStatus() {
  await ensureEventOpsTables();
  const [runtimeRows, eventInfo, customerCount, giftTierCount, prizeCount, heartbeatRows, winnerRows] = await Promise.all([
    db.$queryRaw<RuntimeRow[]>`
      SELECT lifecycle, started_at, ended_at, start_snapshot_json, last_summary_json, updated_at
      FROM event_ops_runtime WHERE id = 'default' LIMIT 1
    `,
    db.eventInfo.findUnique({ where: { id: 'default' } }),
    db.customer.count(),
    db.giftTier.count(),
    db.drawPrize.count(),
    db.$queryRaw<HeartbeatRow[]>`
      SELECT surface, last_seen FROM event_ops_heartbeat WHERE id = 'main-display' LIMIT 1
    `,
    db.$queryRaw<WinnerCountRow[]>`SELECT COUNT(*)::bigint AS count FROM lucky_draw_winner`,
  ]);

  const runtime = runtimeRows[0];
  const lifecycle = runtime?.lifecycle || 'IDLE';
  const heartbeat = heartbeatRows[0];
  const heartbeatAgeMs = heartbeat?.last_seen ? Date.now() - new Date(heartbeat.last_seen).getTime() : null;
  const displayOnline = heartbeatAgeMs !== null && heartbeatAgeMs <= 8000;
  const winnerCount = Number(winnerRows[0]?.count ?? 0);

  const warnings: string[] = [];
  if (!eventInfo?.name?.trim()) warnings.push('Chưa đặt tên sự kiện');
  if (customerCount === 0) warnings.push('Chưa có khách hàng');
  if (giftTierCount === 0) warnings.push('Chưa cấu hình khung quà');
  if (prizeCount === 0) warnings.push('Chưa cấu hình giải quay số');
  if (!displayOnline) warnings.push('Màn hình chính chưa online');
  if (lifecycle !== 'LIVE' && winnerCount > 0) warnings.push(`Đang còn ${winnerCount} kết quả quay số từ phiên trước`);

  return {
    lifecycle,
    startedAt: runtime?.started_at || null,
    endedAt: runtime?.ended_at || null,
    startSnapshot: safeJson(runtime?.start_snapshot_json || '{}'),
    lastSummary: safeJson(runtime?.last_summary_json || '{}'),
    eventInfo,
    counts: {
      customers: customerCount,
      giftTiers: giftTierCount,
      prizes: prizeCount,
      winners: winnerCount,
    },
    display: {
      online: displayOnline,
      surface: heartbeat?.surface || '',
      lastSeen: heartbeat?.last_seen || null,
      ageMs: heartbeatAgeMs,
    },
    warnings,
  };
}

export async function GET() {
  try {
    const status = await readStatus();
    return NextResponse.json(
      { success: true, ...status },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    console.error('Failed to read event operations:', error);
    return NextResponse.json({ success: false, error: 'Không đọc được trạng thái sự kiện' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureEventOpsTables();
    const body = await request.json<any>().catch(() => ({}));
    const action = String(body?.action || '').trim();

    if (action === 'start') {
      const status = await readStatus();
      if (status.lifecycle === 'LIVE') {
        return NextResponse.json({ success: true, alreadyLive: true, ...status });
      }

      const snapshot = {
        startedAt: new Date().toISOString(),
        eventInfo: status.eventInfo,
        counts: status.counts,
        warnings: status.warnings,
      };
      const snapshotJson = JSON.stringify(snapshot);
      await db.$executeRaw`
        UPDATE event_ops_runtime
        SET lifecycle = 'LIVE',
            started_at = NOW(),
            ended_at = NULL,
            start_snapshot_json = ${snapshotJson},
            updated_at = NOW()
        WHERE id = 'default'
      `;
      return NextResponse.json({ success: true, ...(await readStatus()) });
    }

    if (action === 'end') {
      const current = await readStatus();
      if (current.lifecycle !== 'LIVE') {
        return NextResponse.json({ success: false, error: 'Sự kiện chưa ở trạng thái đang diễn ra' }, { status: 400 });
      }

      const result = await archiveEvent(undefined, false);

      return NextResponse.json({ success: true, ...result, status: await readStatus() });
    }

    if (action === 'new-cycle') {
      await db.$executeRaw`
        UPDATE event_ops_runtime
        SET lifecycle = 'IDLE', started_at = NULL, ended_at = NULL,
            start_snapshot_json = '{}', last_summary_json = '{}', updated_at = NOW()
        WHERE id = 'default'
      `;
      return NextResponse.json({ success: true, ...(await readStatus()) });
    }

    return NextResponse.json({ success: false, error: 'Thao tác không hợp lệ' }, { status: 400 });
  } catch (error) {
    console.error('Failed event lifecycle action:', error);
    return NextResponse.json({ success: false, error: 'Không thể cập nhật vòng đời sự kiện' }, { status: 500 });
  }
}
