import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';

// Server only. Every action saves what it changed here, so the Undo button in the message after it
// can put it back. Each one can be undone once, within the hour.

const UNDO_MINUTES = 60;
const ID = /^[0-9a-f-]{36}$/;

export async function recordUndo(kind: string, owner: string, payload: unknown) {
  const id = randomUUID();
  await db().query('INSERT INTO undo_action (id, kind, owner, payload, createdAt) VALUES (?, ?, ?, ?, ?)', [
    id,
    kind,
    owner,
    JSON.stringify(payload),
    new Date(),
  ]);
  // Old entries are cleared as new ones arrive, so the table stays small without a separate job.
  await db().query('DELETE FROM undo_action WHERE createdAt < ?', [new Date(Date.now() - 24 * 3_600_000)]);
  return id;
}

// Marks it used in the same step it's read, so pressing Undo twice can't undo twice.
export async function takeUndo<T>(id: unknown, owner: string) {
  if (typeof id !== 'string' || !ID.test(id)) return null;
  const [result] = await db().query<import('mysql2/promise').ResultSetHeader>(
    'UPDATE undo_action SET usedAt = ? WHERE id = ? AND owner = ? AND usedAt IS NULL AND createdAt > ?',
    [new Date(), id, owner, new Date(Date.now() - UNDO_MINUTES * 60_000)],
  );
  if (result.affectedRows !== 1) return null;
  const [rows] = await db().query<RowDataPacket[]>('SELECT kind, payload FROM undo_action WHERE id = ?', [id]);
  return rows[0] ? { kind: rows[0].kind as string, payload: JSON.parse(rows[0].payload) as T } : null;
}

// Whether the Undo button should still show.
export async function canUndo(id: unknown, owner: string) {
  if (typeof id !== 'string' || !ID.test(id)) return false;
  const [rows] = await db().query<RowDataPacket[]>(
    'SELECT 1 FROM undo_action WHERE id = ? AND owner = ? AND usedAt IS NULL AND createdAt > ?',
    [id, owner, new Date(Date.now() - UNDO_MINUTES * 60_000)],
  );
  return rows.length > 0;
}
