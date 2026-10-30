import { randomUUID } from 'crypto';
import { db } from '@/lib/db';

export async function ensureEventOpsTables() {
  await db.$executeRawUnsafe("INSERT INTO event_ops_runtime (id) VALUES ('default') ON CONFLICT(id) DO NOTHING");
}

export async function createUndoAction(
  actionType: string,
  description: string,
  payload: unknown,
  ttlMinutes = 30,
) {
  await ensureEventOpsTables();
  const id = randomUUID();
  const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);
  const payloadJson = JSON.stringify(payload ?? {});
  await db.$executeRaw`
    INSERT INTO event_ops_undo (id, action_type, description, payload_json, expires_at)
    VALUES (${id}, ${actionType}, ${description}, ${payloadJson}, ${expiresAt})
  `;
  return { id, expiresAt };
}

export type UndoRow = {
  id: string;
  action_type: string;
  description: string;
  payload_json: string;
  created_at: Date;
  expires_at: Date;
  undone_at: Date | null;
};

export async function getLatestUndoAction() {
  await ensureEventOpsTables();
  const rows = await db.$queryRaw<UndoRow[]>`
    SELECT id, action_type, description, payload_json, created_at, expires_at, undone_at
    FROM event_ops_undo
    WHERE undone_at IS NULL AND expires_at > NOW()
    ORDER BY created_at DESC
    LIMIT 1
  `;
  return rows[0] || null;
}

export async function markUndoUsed(id: string) {
  await db.$executeRaw`
    UPDATE event_ops_undo
    SET undone_at = NOW()
    WHERE id = ${id} AND undone_at IS NULL
  `;
}

