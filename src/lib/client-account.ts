import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { checkCoupon, type Coupon } from '@/lib/coupons';

// Identity always comes from the verified server session, never a form field.
export async function clientOffers(email: string) {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT code FROM coupon WHERE active = 1 AND deletedAt IS NULL AND
      (forEveryone = 1 OR EXISTS (SELECT 1 FROM coupon_client c WHERE c.couponId = coupon.id AND c.email = ?))`, [email]);
  const offers: Coupon[] = [];
  for (const row of rows) {
    const result = await checkCoupon(row.code, email);
    if ('coupon' in result) offers.push(result.coupon);
  }
  return offers;
}

export type ClientThread = { id: string; body: string; createdAt: Date; replies: { id: string; body: string; sentAt: Date; unread: boolean }[] };
export async function clientThreads(email: string): Promise<ClientThread[]> {
  const [threads] = await db().query<RowDataPacket[]>(
    'SELECT id, body, createdAt FROM contact_message WHERE LOWER(email) = ? AND deletedAt IS NULL ORDER BY createdAt DESC LIMIT 100', [email]);
  const [replies] = await db().query<RowDataPacket[]>(
    `SELECT r.id, r.messageId, r.body, r.sentAt, NOT EXISTS
      (SELECT 1 FROM client_reply_read v WHERE v.replyId = r.id AND v.email = ?) AS unread
     FROM message_reply r JOIN contact_message m ON m.id = r.messageId
     WHERE LOWER(m.email) = ? AND m.deletedAt IS NULL ORDER BY r.sentAt`, [email, email]);
  return threads.map((thread) => ({ ...thread, replies: replies.filter((r) => r.messageId === thread.id).map((r) => ({ ...r, unread: Boolean(r.unread) })) })) as ClientThread[];
}

export type ClientPayment = { id: string; date: string; label: string; cents: number; method: string };
export async function clientPayments(userId: string, email: string): Promise<ClientPayment[]> {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT CONCAT('order-', id) AS id, DATE_FORMAT(createdAt, '%Y-%m-%d') AS date,
       'Online order: deposit and/or pickup products' AS label, depositCents + productsCents AS cents, 'card' AS method
     FROM shop_order WHERE status = 'paid' AND (userId = ? OR LOWER(clientEmail) = ?)
     UNION ALL SELECT CONCAT('deposit-', id), DATE_FORMAT(depositPaidAt, '%Y-%m-%d'), CONCAT('Deposit: ', styleLabel), depositCents, depositMethod
     FROM booking WHERE source = 'manual' AND depositCents > 0 AND (userId = ? OR LOWER(clientEmail) = ?)
     UNION ALL SELECT CONCAT('balance-', id), DATE_FORMAT(balancePaidAt, '%Y-%m-%d'), CONCAT('At appointment: ', styleLabel), balancePaidCents, balanceMethod
     FROM booking WHERE balancePaidCents > 0 AND (userId = ? OR LOWER(clientEmail) = ?)
     UNION ALL SELECT CONCAT('online-', p.stripeSessionId), DATE_FORMAT(p.paidAt, '%Y-%m-%d'), CONCAT('Paid online: ', b.styleLabel), p.cents, 'card'
     FROM booking_payment p JOIN booking b ON b.id = p.bookingId WHERE p.status = 'paid' AND (b.userId = ? OR LOWER(b.clientEmail) = ?)
     ORDER BY date DESC`, [userId, email, userId, email, userId, email, userId, email]);
  return rows.map((r) => ({ ...r, cents: Number(r.cents) })) as ClientPayment[];
}

// Replies from Ruth the client hasn't marked read, for the badge on the Messages tab.
export async function clientUnreadCount(email: string) {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT COUNT(*) AS n FROM message_reply r JOIN contact_message m ON m.id = r.messageId
      WHERE LOWER(m.email) = ? AND m.deletedAt IS NULL
        AND NOT EXISTS (SELECT 1 FROM client_reply_read v WHERE v.replyId = r.id AND v.email = ?)`,
    [email, email],
  );
  return Number(rows[0]?.n ?? 0);
}
