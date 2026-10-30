import { batch, statement } from '@/lib/sites-db';
import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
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

function toClient(row: WinnerRow) {
  return {
    id: row.id,
    customerName: row.customer_name,
    advisor: row.advisor,
    prizeName: row.prize_name,
    gift: row.gift,
    drawMode: row.draw_mode,
    createdAt: row.created_at,
  };
}

export async function GET() {
  try {
    await ensureEventOpsTables();
    const results=await batch([
      statement("SELECT draw_generation FROM event_ops_runtime WHERE id='default'"),
      statement('SELECT * FROM lucky_draw_winner ORDER BY created_at ASC'),
    ]);
    const rows=results[1].results as unknown as WinnerRow[];
    const generation=(results[0].results[0] as any).draw_generation;

    return NextResponse.json(
      { success: true, winners: rows.map(toClient), generation },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    console.error('Failed to load lucky draw winners:', error);
    return NextResponse.json({ success: false, error: 'Không tải được kết quả quay số' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureEventOpsTables();
    const body = await request.json<any>().catch(() => ({}));
    const id = String(body?.id || '').trim().slice(0, 240);
    const customerName = String(body?.customerName || '').trim().slice(0, 200);
    const advisor = String(body?.advisor || '').trim().slice(0, 200);
    const prizeName = String(body?.prizeName || '').trim().slice(0, 200);
    const gift = String(body?.gift || '').trim().slice(0, 240);
    const drawMode = body?.drawMode === 'advisor' ? 'advisor' : 'customer';

    if (!id || !customerName || !prizeName) {
      return NextResponse.json({ success: false, error: 'Thiếu thông tin người trúng' }, { status: 400 });
    }

    const result=await statement(`INSERT INTO lucky_draw_winner(id,customer_name,advisor,prize_name,gift,draw_mode,created_at)
      SELECT ?,?,?,?,?,?,NOW() WHERE (SELECT draw_generation FROM event_ops_runtime WHERE id='default')=?
      ON CONFLICT(id) DO UPDATE SET id=excluded.id RETURNING *`,[id,customerName,advisor,prizeName,gift,drawMode,body.generation||'']).first<WinnerRow>();

    if (!result) return NextResponse.json({ success: false, error: 'Sự kiện đã được lưu hoặc đặt lại. Vui lòng tải lại trang quay số.' }, { status: 409 });
    return NextResponse.json({ success: true, winner: toClient(result) });
  } catch (error) {
    console.error('Failed to save lucky draw winner:', error);
    return NextResponse.json({ success: false, error: 'Không lưu được người trúng' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await ensureEventOpsTables();
    const results=await batch([
      statement(`INSERT INTO event_ops_undo(id,action_type,description,payload_json,expires_at)
        SELECT ?,'WINNERS_RESET','Khôi phục ' || COUNT(*) || ' kết quả quay số vừa đặt lại',
        json_object('winners',json_group_array(json_object('id',id,'customerName',customer_name,'advisor',advisor,'prizeName',prize_name,'gift',gift,'drawMode',draw_mode))),NOW() + INTERVAL '30 minutes'
        FROM lucky_draw_winner HAVING COUNT(*)>0`,[crypto.randomUUID()]),
      statement('DELETE FROM lucky_draw_winner'),
      statement("UPDATE event_ops_runtime SET draw_generation=? WHERE id='default'",[crypto.randomUUID()]),
      db.remoteCommand.insertStatement({command:'REFRESH_WINNERS',payload:'{}'}),
    ]);
    const cleared=results[1].meta.changes;

    return NextResponse.json({ success: true, cleared });
  } catch (error) {
    console.error('Failed to reset lucky draw winners:', error);
    return NextResponse.json({ success: false, error: 'Không đặt lại được người trúng' }, { status: 500 });
  }
}

