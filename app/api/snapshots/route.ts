import { archiveEvent } from '@/lib/event-archive';
import { randomUUID } from 'crypto';
import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { ensureEventOpsTables } from '@/lib/event-ops-db';

type WinnerRow = {
  id: string;
  customer_name: string;
  advisor: string;
  prize_name: string;
  gift: string;
  draw_mode: string;
  created_at: Date;
};

// GET: list all snapshots, newest first (metadata only, no customers)
export async function GET() {
  try {
    const snapshots = await db.eventSnapshot.findMany({
      orderBy: { savedAt: 'desc' },
      select: {
        id: true, name: true, date: true, location: true,
        savedAt: true, totalCustomers: true, totalFee: true, totalGiftValue: true,
      },
    });
    return NextResponse.json({ success: true, snapshots });
  } catch {
    return NextResponse.json({ success: false, error: 'Lỗi tải danh sách sự kiện' }, { status: 500 });
  }
}

// POST: create a new snapshot from current customers + event info + lucky-draw winners
export async function POST(request: NextRequest) {
  try {
    await ensureEventOpsTables();
    const body = await request.json<any>().catch(() => ({}));
    const customName = typeof body?.name === 'string' ? body.name.trim().slice(0, 200) || undefined : undefined;

    const result = await archiveEvent(customName, true);

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('Failed to save event snapshot:', error);
    return NextResponse.json({ success: false, error: 'Lỗi lưu sự kiện' }, { status: 500 });
  }
}

