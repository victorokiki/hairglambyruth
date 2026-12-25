import { createHmac, timingSafeEqual } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { siteUrl } from '@/data/site';
import { db } from '@/lib/db';

// Server only. The unsubscribe link in offer emails, which Canada's anti-spam law requires. It's signed
// with the site's secret, so nobody can unsubscribe someone else by guessing the link.

function secret() {
  const value = process.env.BETTER_AUTH_SECRET;
  if (!value) throw new Error('BETTER_AUTH_SECRET is not set.');
  return value;
}

const keyFor = (email: string) => createHmac('sha256', secret()).update(`unsubscribe:${email.toLowerCase()}`).digest('base64url').slice(0, 32);

export function isUnsubscribeKey(email: unknown, key: unknown) {
  if (typeof email !== 'string' || typeof key !== 'string' || key.length !== 32) return false;
  return timingSafeEqual(Buffer.from(key), Buffer.from(keyFor(email)));
}

export const unsubscribeUrl = (email: string) =>
  `${siteUrl()}/unsubscribe/?${new URLSearchParams({ e: email.toLowerCase(), k: keyFor(email) })}`;

export async function optOut(email: string) {
  await db().query('INSERT IGNORE INTO email_optout (email, createdAt) VALUES (?, ?)', [email.toLowerCase(), new Date()]);
}

export async function optIn(email: string) {
  await db().query('DELETE FROM email_optout WHERE email = ?', [email.toLowerCase()]);
}

export async function isOptedOut(email: string) {
  const [rows] = await db().query<RowDataPacket[]>('SELECT 1 FROM email_optout WHERE email = ?', [email.toLowerCase()]);
  return rows.length > 0;
}
