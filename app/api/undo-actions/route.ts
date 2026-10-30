import { batch, statement } from '@/lib/sites-db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureEventOpsTables, getLatestUndoAction, markUndoUsed, type UndoRow } from '@/lib/event-ops-db';

type CustomerStatusSnapshot = { id: string; status: string };
type WinnerSnapshot = {
  id: string;
  customerName: string;
  advisor: string;
  prizeName: string;
  gift: string;
  drawMode?: string;
};
function clientUndo(row: UndoRow | null) {
  if (!row) return null;
  return {
    id: row.id,
    type: row.action_type,
    description: row.description,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

export async function GET() {
  try {
    await ensureEventOpsTables();
    return NextResponse.json(
      { success: true, action: clientUndo(await getLatestUndoAction()) },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    console.error('Failed to read undo action:', error);
    return NextResponse.json({ success: false, error: 'Không đọc được thao tác hoàn tác' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureEventOpsTables();
    const body = await request.json<any>().catch(() => ({}));
    const id = String(body?.id || '').trim();
    if (!id) return NextResponse.json({ success: false, error: 'Thiếu mã hoàn tác' }, { status: 400 });

    const rows = await db.$queryRaw<UndoRow[]>`
      SELECT id, action_type, description, payload_json, created_at, expires_at, undone_at
      FROM event_ops_undo
      WHERE id = ${id} AND undone_at IS NULL AND expires_at > NOW()
      LIMIT 1
    `;
    const row = rows[0];
    if (!row) return NextResponse.json({ success: false, error: 'Thao tác đã hết hạn hoặc đã hoàn tác' }, { status: 404 });

    let payload: Record<string, unknown> = {};
    try { payload = JSON.parse(row.payload_json || '{}'); } catch { payload = {}; }

    const token=crypto.randomUUID();
    const guard="EXISTS(SELECT 1 FROM event_ops_undo WHERE id=? AND undo_token=?)";
    const statements=[statement("UPDATE event_ops_undo SET undone_at=NOW(),undo_token=? WHERE id=? AND undone_at IS NULL AND expires_at>NOW()",[token,id])];
    if(row.action_type==='CUSTOMER_STATUS_BULK'){
      const statuses=Array.isArray(payload.statuses)?payload.statuses as CustomerStatusSnapshot[]:[];
      for(const item of statuses)statements.push(statement('UPDATE "Customer" SET status=?,updatedAt=NOW() WHERE id=? AND '+guard,[item.status,item.id,id,token]));
      statements.push(statement('INSERT INTO "RemoteCommand"(id,command,payload) SELECT ?,\'REFRESH_DATA\',\'{"scope":"customers"}\' WHERE '+guard,[crypto.randomUUID(),id,token]));
    }else if(row.action_type==='WINNERS_RESET'){
      const winners=Array.isArray(payload.winners)?payload.winners as WinnerSnapshot[]:[];
      for(const winner of winners)statements.push(statement(`INSERT INTO lucky_draw_winner(id,customer_name,advisor,prize_name,gift,draw_mode)
        SELECT ?,?,?,?,?,? WHERE `+guard+` ON CONFLICT(id) DO UPDATE SET customer_name=excluded.customer_name,advisor=excluded.advisor,prize_name=excluded.prize_name,gift=excluded.gift,draw_mode=excluded.draw_mode`,[winner.id,winner.customerName,winner.advisor||'',winner.prizeName,winner.gift||'',winner.drawMode==='advisor'?'advisor':'customer',id,token]));
      statements.push(statement('INSERT INTO "RemoteCommand"(id,command,payload) SELECT ?,\'REFRESH_WINNERS\',\'{}\' WHERE '+guard,[crypto.randomUUID(),id,token]));
    }else{return NextResponse.json({success:false,error:'Loại hoàn tác chưa được hỗ trợ'},{status:400});}
    const result=await batch(statements);
    if(result[0].meta.changes===0)return NextResponse.json({success:false,error:'Thao tác đã được hoàn tác hoặc hết hạn'},{status:409});

    return NextResponse.json({ success: true, restored: row.description });
  } catch (error) {
    console.error('Failed to undo action:', error);
    return NextResponse.json({ success: false, error: 'Không thể hoàn tác thao tác' }, { status: 500 });
  }
}
