import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { ensureEventOpsTables } from '@/lib/event-ops-db';

type RouteParams = { params: Promise<{ id: string }> };

type SnapshotWinnerRow = {
  winner_id: string;
  customer_name: string;
  advisor: string;
  prize_name: string;
  gift: string;
  draw_mode: string;
  created_at: Date;
};

// GET: full snapshot with all customers + lucky-draw winners
export async function GET(_req: NextRequest, { params }: RouteParams) {
  try {
    await ensureEventOpsTables();
    const { id } = await params;
    const [snapshot, winners] = await Promise.all([
      db.eventSnapshot.findUnique({
        where: { id },
        include: { customers: { orderBy: { investmentFee: 'desc' } } },
      }),
      db.$queryRaw<SnapshotWinnerRow[]>`
        SELECT winner_id, customer_name, advisor, prize_name, gift, draw_mode, created_at
        FROM event_snapshot_winner
        WHERE snapshot_id = ${id}
        ORDER BY created_at ASC
      `,
    ]);
    if (!snapshot) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy sự kiện' }, { status: 404 });
    }
    return NextResponse.json({
      success: true,
      snapshot: {
        ...snapshot,
        winners: winners.map((winner) => ({
          id: winner.winner_id,
          customerName: winner.customer_name,
          advisor: winner.advisor,
          prizeName: winner.prize_name,
          gift: winner.gift,
          drawMode: winner.draw_mode,
          createdAt: winner.created_at,
        })),
      },
    });
  } catch (error) {
    console.error('Failed to load snapshot detail:', error);
    return NextResponse.json({ success: false, error: 'Lỗi tải chi tiết sự kiện' }, { status: 500 });
  }
}

// PATCH: rename snapshot
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const { name } = await req.json<any>();
    if (!name?.trim()) {
      return NextResponse.json({ success: false, error: 'Tên không được để trống' }, { status: 400 });
    }
    const snapshot = await db.eventSnapshot.update({
      where: { id },
      data: { name: name.trim() },
    });
    return NextResponse.json({ success: true, snapshot });
  } catch {
    return NextResponse.json({ success: false, error: 'Lỗi đổi tên sự kiện' }, { status: 500 });
  }
}

// DELETE: remove snapshot; DB cascades both customers and saved winners
export async function DELETE(_req: NextRequest, { params }: RouteParams) {
  try {
    await ensureEventOpsTables();
    const { id } = await params;
    await db.eventSnapshot.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, error: 'Lỗi xóa sự kiện' }, { status: 500 });
  }
}
