import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureEventOpsTables } from '@/lib/event-ops-db';

type HeartbeatRow = {
  surface: string;
  last_seen: Date;
};

export async function GET() {
  try {
    await ensureEventOpsTables();
    const rows = await db.$queryRaw<HeartbeatRow[]>`
      SELECT surface, last_seen
      FROM event_ops_heartbeat
      WHERE id = 'main-display'
      LIMIT 1
    `;
    const row = rows[0];
    const lastSeen = row?.last_seen ? new Date(row.last_seen) : null;
    const ageMs = lastSeen ? Date.now() - lastSeen.getTime() : Number.POSITIVE_INFINITY;
    return NextResponse.json(
      {
        success: true,
        online: ageMs <= 8000,
        delayed: ageMs > 8000 && ageMs <= 20000,
        surface: row?.surface || '',
        lastSeen,
        ageMs: Number.isFinite(ageMs) ? ageMs : null,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    console.error('Failed to read display heartbeat:', error);
    return NextResponse.json({ success: false, online: false, error: 'Không đọc được trạng thái màn hình' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureEventOpsTables();
    const body = await request.json<any>().catch(() => ({}));
    const surface = String(body?.surface || 'main').trim().slice(0, 40) || 'main';
    await db.$executeRaw`
      INSERT INTO event_ops_heartbeat (id, surface, last_seen, updated_at)
      VALUES ('main-display', ${surface}, NOW(), NOW())
      ON CONFLICT (id)
      DO UPDATE SET surface = EXCLUDED.surface, last_seen = NOW(), updated_at = NOW()
    `;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to write display heartbeat:', error);
    return NextResponse.json({ success: false, error: 'Không cập nhật được heartbeat' }, { status: 500 });
  }
}
