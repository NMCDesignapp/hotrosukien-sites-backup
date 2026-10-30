import { batch, statement } from '@/lib/sites-db';
import { isCustomerSortDirection } from '@/lib/customer-sort';
import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';

// Commands that are broadcast to multiple pollers (main display + lucky-draw)
// are never deleted by a single consumer — they self-expire here instead, so
// whichever page polls first doesn't silently swallow it before the other
// page gets a chance to see it.
const BROADCAST_TTL_MS = 15_000;
// A persistent setting in the existing table; never consumed as a transient command.
const SORT_SETTING_ID = 'customer-fee-sort-order';

// GET pending commands (polling from main app)
export async function GET() {
  try {
    const cutoff = new Date(Date.now() - BROADCAST_TTL_MS);
    const [commands, sortSetting] = await Promise.all([db.remoteCommand.findMany({
      where: { id: { not: SORT_SETTING_ID }, createdAt: { gte: cutoff } },
      orderBy: { createdAt: 'asc' },
      take: 50,
    }), db.remoteCommand.findUnique({ where: { id: SORT_SETTING_ID } })]);
    const sortDirection = isCustomerSortDirection(sortSetting?.payload) ? sortSetting.payload : 'desc';
    return NextResponse.json(
      { success: true, commands, sortDirection },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Failed to load commands' }, { status: 500 });
  }
}

// POST send a command from remote
export async function POST(request: NextRequest) {
  try {
    const { command, payload } = await request.json<any>();
    if (!command) {
      return NextResponse.json({ success: false, error: 'Command is required' }, { status: 400 });
    }
    if (command === 'SET_SORT_ORDER') {
      if (!isCustomerSortDirection(payload?.direction)) {
        return NextResponse.json({ success: false, error: 'Invalid sort direction' }, { status: 400 });
      }
      await db.remoteCommand.upsert({
        where: { id: SORT_SETTING_ID },
        create: { id: SORT_SETTING_ID, command, payload: payload.direction },
        update: { payload: payload.direction },
      });
      return NextResponse.json({ success: true, sortDirection: payload.direction });
    }
    const cmd={id:crypto.randomUUID(),command,payload:payload?JSON.stringify(payload):'{}',createdAt:new Date()};
    await batch([
      statement('DELETE FROM "RemoteCommand" WHERE id != ? AND createdAt < ?',[SORT_SETTING_ID,new Date(Date.now()-BROADCAST_TTL_MS)]),
      db.remoteCommand.insertStatement(cmd),
    ]);

    return NextResponse.json({ success: true, command: cmd });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Failed to send command' }, { status: 500 });
  }
}

// DELETE consumed commands (after main app processes them)
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ids = searchParams.get('ids');
    if (ids) {
      const idList = ids.split(',');
      await db.remoteCommand.deleteMany({
        where: { id: { in: idList, not: SORT_SETTING_ID } },
      });
    } else {
      // Delete all commands
      await db.remoteCommand.deleteMany({ where: { id: { not: SORT_SETTING_ID } } });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Failed to delete commands' }, { status: 500 });
  }
}
