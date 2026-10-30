import { randomUUID } from 'crypto';
import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

type RecruitmentRow = {
  id: string;
  name: string;
  manager: string;
  attending: boolean;
  note: string;
  created_at: Date;
  updated_at: Date;
};

async function ensureRecruitmentTable() {
  
  
}

function toClientCandidate(row: RecruitmentRow) {
  return {
    id: row.id,
    name: row.name,
    advisor: row.manager,
    investmentFee: 0,
    gift: '',
    giftValue: 0,
    status: row.attending ? 'Chưa nhận quà' : 'Không nhận quà',
    note: row.note,
    attending: row.attending,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET() {
  try {
    await ensureRecruitmentTable();
    const rows = await db.$queryRaw<RecruitmentRow[]>`
      SELECT id, name, manager, attending, note, created_at, updated_at
      FROM recruitment_candidate
      ORDER BY created_at ASC, name ASC
    `;
    return NextResponse.json({ success: true, candidates: rows.map(toClientCandidate) });
  } catch (error) {
    console.error('Failed to load recruitment candidates:', error);
    return NextResponse.json({ success: false, error: 'Không thể tải danh sách ứng viên' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureRecruitmentTable();
    const body = await request.json<any>();
    const id = typeof body?.id === 'string' && body.id ? body.id : randomUUID();
    const name = String(body?.name || '').trim();
    const manager = String(body?.advisor || '').trim();
    const note = String(body?.note || '').trim();
    const attending = body?.status !== 'Không nhận quà';

    if (!name) {
      return NextResponse.json({ success: false, error: 'Tên ứng viên là bắt buộc' }, { status: 400 });
    }

    if (body?.id) {
      await db.$executeRaw`
        UPDATE recruitment_candidate
        SET name = ${name}, manager = ${manager}, attending = ${attending}, note = ${note}, updated_at = NOW()
        WHERE id = ${id}
      `;
    } else {
      await db.$executeRaw`
        INSERT INTO recruitment_candidate (id, name, manager, attending, note)
        VALUES (${id}, ${name}, ${manager}, ${attending}, ${note})
      `;
    }

    const rows = await db.$queryRaw<RecruitmentRow[]>`
      SELECT id, name, manager, attending, note, created_at, updated_at
      FROM recruitment_candidate
      WHERE id = ${id}
      LIMIT 1
    `;
    if (!rows[0]) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy ứng viên' }, { status: 404 });
    }

    return NextResponse.json({ success: true, candidate: toClientCandidate(rows[0]), customer: toClientCandidate(rows[0]) });
  } catch (error) {
    console.error('Failed to save recruitment candidate:', error);
    return NextResponse.json({ success: false, error: 'Không thể lưu ứng viên' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await ensureRecruitmentTable();
    const body = await request.json<any>().catch(() => ({}));
    const status = String(body?.status || '');
    if (status !== 'Chưa nhận quà' && status !== 'Không nhận quà') {
      return NextResponse.json({ success: false, error: 'Trạng thái không hợp lệ' }, { status: 400 });
    }
    const attending = status === 'Chưa nhận quà';
    const updated = await db.$executeRaw`
      UPDATE recruitment_candidate
      SET attending = ${attending}, updated_at = NOW()
    `;
    return NextResponse.json({ success: true, updated });
  } catch (error) {
    console.error('Failed to update recruitment attendance:', error);
    return NextResponse.json({ success: false, error: 'Không thể cập nhật trạng thái ứng viên' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureRecruitmentTable();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
    }
    await db.$executeRaw`DELETE FROM recruitment_candidate WHERE id = ${id}`;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete recruitment candidate:', error);
    return NextResponse.json({ success: false, error: 'Không thể xóa ứng viên' }, { status: 500 });
  }
}
