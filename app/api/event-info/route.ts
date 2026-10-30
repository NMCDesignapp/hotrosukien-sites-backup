import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

// GET event info
export async function GET() {
  try {
    let eventInfo = await db.eventInfo.findUnique({ where: { id: 'default' } });
    if (!eventInfo) {
      eventInfo = await db.eventInfo.create({
        data: {
          id: 'default',
          name: 'HỘI NGHỊ KHÁCH HÀNG',
          date: '',
          location: 'TP. Hồ Chí Minh',
        },
      });
    }
    return NextResponse.json({ success: true, eventInfo });
  } catch (error: unknown) {
    console.error('EventInfo GET error:', error);
    const message = error instanceof Error ? error.message : 'Failed to load event info';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// POST update event info
export async function POST(request: NextRequest) {
  try {
    const { name, date, location, bannerImage, bannerImage2 } = await request.json<any>();

    const eventInfo = await db.eventInfo.upsert({
      where: { id: 'default' },
      update: { name, date, location, bannerImage, bannerImage2 },
      create: { id: 'default', name, date, location, bannerImage, bannerImage2 },
    });

    return NextResponse.json({ success: true, eventInfo });
  } catch (error: unknown) {
    console.error('EventInfo POST error:', error);
    const message = error instanceof Error ? error.message : 'Failed to save event info';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
