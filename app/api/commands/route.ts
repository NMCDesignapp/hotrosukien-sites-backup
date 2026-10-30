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
    const results=await batch([
      statement('SELECT * FROM "RemoteCommand" WHERE id != ? AND createdAt >= ? ORDER BY createdAt ASC LIMIT 50',[SORT_SETTING_ID,cutoff]),
      statement('SELECT payload FROM "RemoteCommand" WHERE id=?',[SORT_SETTING_ID]),
      statement("SELECT surface,last_seen FROM event_ops_heartbeat WHERE id='main-display'"),
    ]);
    const commands=results[0].results;
    const savedSort=(results[1].results[0] as any)?.payload;
    const sortDirection = isCustomerSortDirection(savedSort) ? savedSort : 'desc';
    const heartbeat=results[2].results[0] as any;
    const display={online:!!heartbeat&&Date.now()-new Date(heartbeat.last_seen).getTime()<=8000,surface:heartbeat?.surface||'',lastSeen:heartbeat?.last_seen||null};
    return NextResponse.json(
      { success: true, commands, sortDirection, display, serverTime: Date.now() },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Failed to load commands' }, { status: 500 });
  }
}

// POST send a command from remote
export async function POST(request: NextRequest) {
  try {
    const { command, payload, requestId } = await request.json<any>();
    if (typeof command!=='string'||!command||command.length>80) {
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
    const id=typeof requestId==='string'&&/^[a-f\d-]{36}$/i.test(requestId)?requestId:crypto.randomUUID();
    const cmd={id,command,payload:payload?JSON.stringify(payload):'{}',createdAt:new Date()};
    await batch([
      statement('DELETE FROM "RemoteCommand" WHERE id != ? AND createdAt < ?',[SORT_SETTING_ID,new Date(Date.now()-BROADCAST_TTL_MS)]),
      db.remoteCommand.insertStatement(cmd,'ON CONFLICT(id) DO NOTHING'),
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
