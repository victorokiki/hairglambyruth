import { randomUUID } from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';

// Server only. Ruth's team: accounts with role 'staff'. Ruth's own account is 'admin'.

export type Member = { id: string; name: string; email: string; addedAt: Date };

export async function listTeam(): Promise<Member[]> {
  const [rows] = await db().query<RowDataPacket[]>(
    "SELECT id, name, email, updatedAt AS addedAt FROM `user` WHERE role = 'staff' ORDER BY name",
  );
  return rows as unknown as Member[];
}

export async function getMember(id: string) {
  const [rows] = await db().query<RowDataPacket[]>('SELECT id, name, email, role FROM `user` WHERE id = ?', [id]);
  return (rows[0] as { id: string; name: string; email: string; role: string } | undefined) ?? null;
}

export type AddResult =
  | { id: string; isNew: boolean; name: string; email: string }
  | { problem: 'owner' | 'already' };

// Someone who already has an account keeps it and their password, and becomes a team member.
// Someone new gets an account with no password; the invite email lets them choose one.
export async function addMember(firstName: string, lastName: string, email: string): Promise<AddResult> {
  const [found] = await db().query<RowDataPacket[]>('SELECT id, name, role FROM `user` WHERE LOWER(email) = ?', [email]);
  const existing = found[0];
  if (existing?.role === 'admin') return { problem: 'owner' };
  if (existing?.role === 'staff') return { problem: 'already' };
  if (existing) {
    await setRole(existing.id, 'staff');
    return { id: existing.id, isNew: false, name: existing.name, email };
  }
  const id = randomUUID();
  const now = new Date();
  const name = `${firstName} ${lastName}`;
  // Marked confirmed: the invite goes to this address, and setting a password from it proves they own it.
  await db().query(
    'INSERT INTO `user` (id, name, email, emailVerified, firstName, lastName, role, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)',
    [id, name, email, firstName, lastName, 'staff', now, now],
  );
  return { id, isNew: true, name, email };
}

export async function setRole(id: string, role: 'staff' | 'client') {
  const [result] = await db().query<ResultSetHeader>("UPDATE `user` SET role = ?, updatedAt = ? WHERE id = ? AND role <> 'admin'", [
    role,
    new Date(),
    id,
  ]);
  return result.affectedRows === 1;
}

// Signs someone out everywhere, so a removed team member loses the admin straight away.
export async function signOutEverywhere(id: string) {
  await db().query('DELETE FROM `session` WHERE userId = ?', [id]);
}
