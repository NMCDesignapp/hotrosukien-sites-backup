import { batch, statement } from '@/lib/sites-db';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const prizes = await db.drawPrize.findMany({ orderBy: { order: 'asc' } });
    return NextResponse.json({ success: true, prizes });
  } catch (error: unknown) {
    console.error('DrawPrizes GET error:', error);
    const message = error instanceof Error ? error.message : 'Failed to fetch draw prizes';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { prizes } = await request.json<any>();
    if (!Array.isArray(prizes) || prizes.length > 100 || prizes.some(p => typeof p.name !== 'string' || !p.name.trim() || !Number.isInteger(p.quantity) || p.quantity < 1)) {
      return NextResponse.json({ success: false, error: 'Thông tin giải không hợp lệ' }, { status: 400 });
    }
    const existing=await db.drawPrize.findMany({orderBy:{order:'asc'}});
    const retained=new Set<string>();
    const created=prizes.map((prize,order)=>{
      const match=existing.find(p=>!retained.has(p.id)&&(prize.id?p.id===prize.id:p.name===prize.name&&p.gift===(prize.gift||'')));
      const id=match?.id||crypto.randomUUID();retained.add(id);
      return {id,name:prize.name.trim(),quantity:prize.quantity,gift:prize.gift||'',order};
    });
    await batch([statement('DELETE FROM "DrawPrize"'),...created.map(row=>db.drawPrize.insertStatement(row))]);

    return NextResponse.json({ success: true, prizes: created });
  } catch (error: unknown) {
    console.error('DrawPrizes POST error:', error);
    const message = error instanceof Error ? error.message : 'Failed to save draw prizes';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

