import { batch, statement } from '@/lib/sites-db';
import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

// POST: replace current customer list with snapshot's customers
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const snapshot = await db.eventSnapshot.findUnique({
      where: { id },
      include: { customers: true },
    });
    if (!snapshot) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy sự kiện' }, { status: 404 });
    }

    // Replace all customers atomically
    await batch([statement('DELETE FROM "Customer"'),statement('DELETE FROM customer_highlight_state'),...snapshot.customers.map(c=>db.customer.insertStatement({name:c.name,advisor:c.advisor,investmentFee:c.investmentFee,gift:c.gift,gift2:(c as {gift2?:string}).gift2||'',giftValue:c.giftValue,status:c.status,note:c.note}))]);
    await db.remoteCommand.create({data:{command:'REFRESH_DATA',payload:'{"scope":"customers"}'}});

    return NextResponse.json({ success: true, restored: snapshot.customers.length });
  } catch {
    return NextResponse.json({ success: false, error: 'Lỗi khôi phục danh sách' }, { status: 500 });
  }
}
