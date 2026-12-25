import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';

// Server only. Ruth's inbox: messages from the Contact page, and her replies.

export type Message = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  body: string;
  createdAt: Date;
  readAt: Date | null;
  replies: number;
};

export async function saveMessage(message: { name: string; email: string; phone: string; body: string }) {
  await db().query('INSERT INTO contact_message (id, name, email, phone, body, createdAt) VALUES (?, ?, ?, ?, ?, ?)', [
    randomUUID(),
    message.name,
    message.email,
    message.phone || null,
    message.body,
    new Date(),
  ]);
}

export async function listMessages(filter: 'all' | 'unread' | 'unanswered') {
  const where = filter === 'unread' ? 'AND m.readAt IS NULL' : filter === 'unanswered' ? 'AND NOT EXISTS (SELECT 1 FROM message_reply r WHERE r.messageId = m.id)' : '';
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT m.*, (SELECT COUNT(*) FROM message_reply r WHERE r.messageId = m.id) AS replies
       FROM contact_message m WHERE m.deletedAt IS NULL ${where} ORDER BY m.createdAt DESC LIMIT 200`,
  );
  return rows.map((row) => ({ ...row, replies: Number(row.replies) })) as unknown as Message[];
}

export async function unreadCount() {
  const [rows] = await db().query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM contact_message WHERE readAt IS NULL AND deletedAt IS NULL');
  return Number(rows[0]?.n ?? 0);
}

export async function getMessage(id: string) {
  const [rows] = await db().query<RowDataPacket[]>('SELECT * FROM contact_message WHERE id = ?', [id]);
  if (!rows[0]) return null;
  const [replies] = await db().query<RowDataPacket[]>('SELECT id, body, sentAt FROM message_reply WHERE messageId = ? ORDER BY sentAt', [id]);
  return {
    ...(rows[0] as unknown as Omit<Message, 'replies'> & { deletedAt: Date | null }),
    replies: replies as { id: string; body: string; sentAt: Date }[],
  };
}

export async function setRead(id: string, read: boolean) {
  await db().query('UPDATE contact_message SET readAt = ? WHERE id = ?', [read ? new Date() : null, id]);
}

export async function setDeleted(id: string, deleted: boolean) {
  await db().query('UPDATE contact_message SET deletedAt = ? WHERE id = ?', [deleted ? new Date() : null, id]);
}

export async function saveReply(messageId: string, body: string, id = randomUUID()) {
  await db().query('INSERT INTO message_reply (id, messageId, body, sentAt) VALUES (?, ?, ?, ?)', [id, messageId, body, new Date()]);
}
