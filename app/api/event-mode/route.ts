import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

type EventMode = 'CUSTOMER' | 'RECRUITMENT';

async function ensureEventModeTable() {
  
  await db.$executeRawUnsafe(`
    INSERT INTO event_mode_config (id, mode)
    VALUES ('default', 'CUSTOMER')
    ON CONFLICT (id) DO NOTHING
  `);
}

export async function GET() {
  try {
    await ensureEventModeTable();
    const rows = await db.$queryRaw<Array<{ mode: string }>>`
      SELECT mode FROM event_mode_config WHERE id = 'default' LIMIT 1
    `;
    const mode: EventMode = rows[0]?.mode === 'RECRUITMENT' ? 'RECRUITMENT' : 'CUSTOMER';
    return NextResponse.json({ success: true, mode });
  } catch (error) {
    console.error('Failed to load event mode:', error);
    return NextResponse.json({ success: false, error: 'Không thể tải chế độ sự kiện' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json<any>().catch(() => ({}));
    const mode = body?.mode as EventMode | undefined;
    if (mode !== 'CUSTOMER' && mode !== 'RECRUITMENT') {
      return NextResponse.json({ success: false, error: 'Chế độ sự kiện không hợp lệ' }, { status: 400 });
    }

    await ensureEventModeTable();
    await db.$executeRaw`
      UPDATE event_mode_config
      SET mode = ${mode}, updated_at = NOW()
      WHERE id = 'default'
    `;

    // Main display consumes this command almost immediately. Other Remote
    // devices still recover the persisted mode through their periodic refresh.
    await db.remoteCommand.create({
      data: {
        command: 'SET_EVENT_MODE',
        payload: JSON.stringify({ mode }),
      },
    });

    return NextResponse.json({ success: true, mode });
  } catch (error) {
    console.error('Failed to save event mode:', error);
    return NextResponse.json({ success: false, error: 'Không thể đổi chế độ sự kiện' }, { status: 500 });
  }
}
