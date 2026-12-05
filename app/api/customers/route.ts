import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { createUndoAction } from '@/lib/event-ops-db';

const ALLOWED_STATUSES = new Set(['Chưa nhận quà', 'Đã nhận quà', 'Không nhận quà']);
const ALLOWED_MC_HIGHLIGHTS = new Set(['', 'green', 'pink', 'yellow']);

type HighlightRow = {
  customer_id: string;
  color: string;
};

let highlightTableReady: Promise<void> | null = null;

function ensureCustomerHighlightTable() {
  if (!highlightTableReady) {
    highlightTableReady = Promise.resolve();
  }
  return highlightTableReady;
}

function normalizeHighlight(value: unknown) {
  const color = String(value || '');
  return ALLOWED_MC_HIGHLIGHTS.has(color) ? color : '';
}

async function readHighlightMap() {
  await ensureCustomerHighlightTable();
  const rows = await db.$queryRaw<HighlightRow[]>`
    SELECT customer_id, color
    FROM customer_highlight_state
  `;
  return new Map(rows.map((row) => [row.customer_id, normalizeHighlight(row.color)]));
}

async function enrichCustomer<T extends { id: string; mcRead?: boolean }>(customer: T) {
  const highlights = await readHighlightMap();
  const hasStoredHighlight = highlights.has(customer.id);
  return {
    ...customer,
    mcHighlight: hasStoredHighlight
      ? highlights.get(customer.id) || ''
      : customer.mcRead ? 'yellow' : '',
  };
}

// GET all customers
export async function GET() {
  try {
    const customers = await db.customer.findMany({
      orderBy: { investmentFee: 'desc' },
    });
    const highlights = await readHighlightMap();
    const enrichedCustomers = customers.map((customer) => ({
      ...customer,
      mcHighlight: highlights.has(customer.id)
        ? highlights.get(customer.id) || ''
        : customer.mcRead ? 'yellow' : '',
    }));
    return NextResponse.json(
      { success: true, customers: enrichedCustomers },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    console.error('Failed to load customers:', error);
    return NextResponse.json({ success: false, error: 'Failed to load customers' }, { status: 500 });
  }
}

// POST create or update customer details.
// On updates, fields omitted by a client are preserved instead of being reset.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json<any>();
    const { id, name, advisor, investmentFee, gift, gift2, giftValue, status, note, mcRead } = body;

    if (!name || String(name).trim() === '') {
      return NextResponse.json({ success: false, error: 'Tên khách hàng là bắt buộc' }, { status: 400 });
    }

    if (status !== undefined && !ALLOWED_STATUSES.has(String(status))) {
      return NextResponse.json({ success: false, error: 'Trạng thái không hợp lệ' }, { status: 400 });
    }

    let customer;
    if (id) {
      const data: {
        name: string;
        advisor?: string;
        investmentFee?: number;
        gift?: string;
        gift2?: string;
        giftValue?: number;
        status?: string;
        note?: string;
        mcRead?: boolean;
      } = {
        name: String(name).trim(),
      };

      if (advisor !== undefined) data.advisor = String(advisor).trim();
      if (investmentFee !== undefined) data.investmentFee = parseFloat(String(investmentFee)) || 0;
      if (gift !== undefined) data.gift = String(gift || '');
      if (gift2 !== undefined) data.gift2 = String(gift2 || '');
      if (giftValue !== undefined) data.giftValue = parseFloat(String(giftValue)) || 0;
      if (status !== undefined) data.status = String(status);
      if (note !== undefined) data.note = String(note || '');
      if (mcRead !== undefined) data.mcRead = Boolean(mcRead);

      customer = await db.customer.update({ where: { id: String(id) }, data });
    } else {
      customer = await db.customer.create({
        data: {
          name: String(name).trim(),
          advisor: String(advisor || '').trim(),
          investmentFee: parseFloat(String(investmentFee)) || 0,
          gift: String(gift || ''),
          gift2: String(gift2 || ''),
          giftValue: parseFloat(String(giftValue)) || 0,
          status: status ? String(status) : 'Chưa nhận quà',
          note: String(note || ''),
          mcRead: Boolean(mcRead),
        },
      });
    }

    return NextResponse.json({ success: true, customer: await enrichCustomer(customer) });
  } catch (error) {
    console.error('Failed to save customer:', error);
    return NextResponse.json({ success: false, error: 'Failed to save customer' }, { status: 500 });
  }
}

// PATCH supports both one-customer status changes and the existing bulk action.
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json<any>();
    const id = typeof body?.id === 'string' ? body.id.trim() : '';

    if (id && typeof body?.mcHighlight === 'string') {
      const mcHighlight = normalizeHighlight(body.mcHighlight);
      if (!ALLOWED_MC_HIGHLIGHTS.has(String(body.mcHighlight || ''))) {
        return NextResponse.json({ success: false, error: 'Màu đánh dấu không hợp lệ' }, { status: 400 });
      }

      await ensureCustomerHighlightTable();
      await db.$executeRaw`
        INSERT INTO customer_highlight_state (customer_id, color, updated_at)
        VALUES (${id}, ${mcHighlight}, NOW())
        ON CONFLICT (customer_id)
        DO UPDATE SET color = EXCLUDED.color, updated_at = NOW()
      `;

      const customer = await db.customer.findUnique({ where: { id } });
      if (!customer) {
        return NextResponse.json({ success: false, error: 'Không tìm thấy khách hàng' }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        updated: 1,
        customer: { ...customer, mcHighlight },
      });
    }

    if (id && typeof body?.mcRead === 'boolean') {
      const customer = await db.customer.update({
        where: { id },
        data: { mcRead: body.mcRead },
      });
      return NextResponse.json({ success: true, updated: 1, customer });
    }

    const status = String(body?.status || '');
    if (!ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ success: false, error: 'Trạng thái không hợp lệ' }, { status: 400 });
    }

    if (id) {
      const customer = await db.customer.update({
        where: { id },
        data: { status },
      });
      return NextResponse.json({ success: true, updated: 1, customer });
    }

    const previous = await db.customer.findMany({ select: { id: true, status: true } });
    const changed = previous.filter((item) => item.status !== status);
    let undoId: string | null = null;
    if (changed.length > 0) {
      const undo = await createUndoAction(
        'CUSTOMER_STATUS_BULK',
        `Hoàn tác đổi trạng thái ${changed.length} khách hàng`,
        { statuses: changed },
      );
      undoId = undo.id;
    }

    const result = await db.customer.updateMany({ data: { status } });
    return NextResponse.json({ success: true, updated: result.count, undoId });
  } catch (error) {
    console.error('Failed to update customer status:', error);
    return NextResponse.json({ success: false, error: 'Failed to update customers' }, { status: 500 });
  }
}

// DELETE customer
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
    }
    // Idempotent delete: repeated taps/devices may race on the same customer.
    // deleteMany returns count=0 instead of Prisma P2025 when the row is already gone.
    const result = await db.customer.deleteMany({ where: { id } });
    try {
      await ensureCustomerHighlightTable();
      await db.$executeRaw`DELETE FROM customer_highlight_state WHERE customer_id = ${id}`;
    } catch (highlightError) {
      console.warn('Failed to clean customer highlight state:', highlightError);
    }
    return NextResponse.json({ success: true, deleted: result.count });
  } catch (error) {
    console.error('Failed to delete customer:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete customer' }, { status: 500 });
  }
}
