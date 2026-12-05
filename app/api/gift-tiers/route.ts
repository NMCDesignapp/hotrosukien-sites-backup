import { batch, statement } from '@/lib/sites-db';
import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

// GET all gift tiers
export async function GET() {
  try {
    const tiers = await db.giftTier.findMany({
      orderBy: { order: 'asc' },
    });
    return NextResponse.json({ success: true, tiers });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Failed to load gift tiers' }, { status: 500 });
  }
}

// POST save all gift tiers (replace all)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json<any>();
    const tiers = body.tiers;

    if (!Array.isArray(tiers)) {
      return NextResponse.json({ success: false, error: 'Invalid tiers data' }, { status: 400 });
    }

    if (tiers.length > 100 || tiers.some(t => typeof t.giftName !== 'string' || !t.giftName.trim() || (t.giftName2 !== undefined && typeof t.giftName2 !== 'string') || !Number.isFinite(t.minFee) || !Number.isFinite(t.maxFee) || !Number.isFinite(t.giftValue) || t.minFee < 0 || t.maxFee < t.minFee || t.giftValue < 0)) {
      return NextResponse.json({ success: false, error: 'Thông tin quà không hợp lệ' }, { status: 400 });
    }
    await batch([statement('DELETE FROM "GiftTier"'), ...tiers.map((tier,order)=>db.giftTier.insertStatement({minFee:tier.minFee,maxFee:tier.maxFee,giftName:tier.giftName.trim(),giftName2:typeof tier.giftName2==='string'?tier.giftName2.trim():'',giftValue:tier.giftValue,order}))]);
    const updated=await db.giftTier.findMany({orderBy:{order:'asc'}});

    return NextResponse.json({ success: true, tiers: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Failed to save gift tiers' }, { status: 500 });
  }
}

