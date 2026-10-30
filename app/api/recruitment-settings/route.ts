import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

const DEFAULT_SETTINGS = {
  name: 'SỰ KIỆN TUYỂN DỤNG',
  date: '',
  location: '',
  attendanceTitle: 'Tham dự BVLN',
};

async function ensureTable() {
  

  await db.$executeRawUnsafe(`
    INSERT INTO recruitment_event_config (id, name, date, location, attendance_title)
    VALUES ('default', 'SỰ KIỆN TUYỂN DỤNG', '', '', 'Tham dự BVLN')
    ON CONFLICT (id) DO NOTHING
  `);
}

export async function GET() {
  try {
    await ensureTable();
    const rows = await db.$queryRaw<Array<{
      name: string;
      date: string;
      location: string;
      attendance_title: string;
    }>>`
      SELECT name, date, location, attendance_title
      FROM recruitment_event_config
      WHERE id = 'default'
      LIMIT 1
    `;

    const row = rows[0];
    return NextResponse.json({
      success: true,
      settings: row ? {
        name: row.name,
        date: row.date,
        location: row.location,
        attendanceTitle: row.attendance_title,
      } : DEFAULT_SETTINGS,
    });
  } catch (error) {
    console.error('Failed to load recruitment settings:', error);
    return NextResponse.json({ success: false, error: 'Không thể tải cài đặt tuyển dụng' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json<any>().catch(() => ({}));
    const name = String(body?.name || DEFAULT_SETTINGS.name).trim() || DEFAULT_SETTINGS.name;
    const date = String(body?.date || '').trim();
    const location = String(body?.location || '').trim();
    const attendanceTitle = String(body?.attendanceTitle || DEFAULT_SETTINGS.attendanceTitle).trim() || DEFAULT_SETTINGS.attendanceTitle;

    if (name.length > 120 || date.length > 80 || location.length > 160 || attendanceTitle.length > 100) {
      return NextResponse.json({ success: false, error: 'Nội dung cài đặt quá dài' }, { status: 400 });
    }

    await ensureTable();
    await db.$executeRaw`
      UPDATE recruitment_event_config
      SET name = ${name},
          date = ${date},
          location = ${location},
          attendance_title = ${attendanceTitle},
          updated_at = NOW()
      WHERE id = 'default'
    `;

    const settings = { name, date, location, attendanceTitle };
    await db.remoteCommand.create({
      data: {
        command: 'REFRESH_RECRUITMENT_SETTINGS',
        payload: JSON.stringify(settings),
      },
    });

    return NextResponse.json({ success: true, settings });
  } catch (error) {
    console.error('Failed to save recruitment settings:', error);
    return NextResponse.json({ success: false, error: 'Không thể lưu cài đặt tuyển dụng' }, { status: 500 });
  }
}
