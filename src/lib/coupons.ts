import { hasFeature, isSuspended } from '@/lib/platform';
import { site } from '@/data/site';
import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { type CouponTerms, describeDiscount, normalizeCode } from '@/lib/coupon-math';
import { vipEmails } from '@/lib/admin';
import { db } from '@/lib/db';
import { nowAtSalon } from '@/lib/schedule-time';

// Server only. Ruth's coupon codes, and the checks a code must pass before it takes anything off.

export type Coupon = CouponTerms & {
  id: string;
  forEveryone: boolean;
  startsOn: string | null;
  endsOn: string | null;
  maxUses: number | null;
  onePerClient: boolean;
  showBanner: boolean;
  bannerText: string | null;
  active: boolean;
};

const COLUMNS = `id, code, kind, value, forEveryone, DATE_FORMAT(startsOn, '%Y-%m-%d') AS startsOn,
  DATE_FORMAT(endsOn, '%Y-%m-%d') AS endsOn, maxUses, onePerClient, showBanner, bannerText, active`;

const toCoupon = (row: RowDataPacket) =>
  ({
    ...row,
    forEveryone: Boolean(row.forEveryone),
    onePerClient: Boolean(row.onePerClient),
    showBanner: Boolean(row.showBanner),
    active: Boolean(row.active),
  }) as unknown as Coupon;

const today = () => nowAtSalon().slice(0, 10);

export const isRunning = (coupon: Coupon, day = today()) =>
  coupon.active && (!coupon.startsOn || coupon.startsOn <= day) && (!coupon.endsOn || coupon.endsOn >= day);

export type CouponProblem = 'unknown' | 'not-yet' | 'ended' | 'used-up' | 'need-email' | 'not-yours' | 'already-used';

export const couponMessages: Record<CouponProblem, string> = {
  unknown: 'We don’t recognise that code. Check the spelling and try again.',
  'not-yet': 'That code isn’t on yet.',
  ended: 'That code has ended.',
  'used-up': 'That code has been fully used.',
  'need-email': 'Enter your email in Your details first, so we can check the code is yours.',
  'not-yours': `That code isn’t available for this email address. Use the email ${site.owner} knows you by.`,
  'already-used': 'You’ve already used that code.',
};

const paidUses = async (code: string, email?: string) => {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT COUNT(*) AS uses FROM shop_order WHERE status = 'paid' AND couponCode = ? AND (? IS NULL OR clientEmail = ?)`,
    [code, email ?? null, email ?? null],
  );
  return Number(rows[0]?.uses ?? 0);
};

// Without an email it checks everything it can, so a code can be tried before the details are filled in.
// Checkout always calls it again with the email.
export async function checkCoupon(rawCode: unknown, rawEmail: unknown): Promise<{ coupon: Coupon } | { problem: CouponProblem }> {
  if (!(await hasFeature('coupons'))) return { problem: 'unknown' };
  const code = normalizeCode(rawCode);
  const email = String(rawEmail ?? '').trim().toLowerCase();
  const [rows] = await db().query<RowDataPacket[]>(`SELECT ${COLUMNS} FROM coupon WHERE code = ? AND deletedAt IS NULL`, [code]);
  if (!rows[0]) return { problem: 'unknown' };
  const coupon = toCoupon(rows[0]);
  if (!coupon.active) return { problem: 'unknown' };
  const day = today();
  if (coupon.startsOn && coupon.startsOn > day) return { problem: 'not-yet' };
  if (coupon.endsOn && coupon.endsOn < day) return { problem: 'ended' };
  if (coupon.maxUses !== null && (await paidUses(coupon.code)) >= coupon.maxUses) return { problem: 'used-up' };

  if (!coupon.forEveryone) {
    if (!email) return { problem: 'need-email' };
    const [allowed] = await db().query<RowDataPacket[]>('SELECT 1 FROM coupon_client WHERE couponId = ? AND email = ?', [coupon.id, email]);
    if (!allowed[0]) return { problem: 'not-yours' };
  }
  if (coupon.onePerClient && email && (await paidUses(coupon.code, email)) > 0) return { problem: 'already-used' };
  return { coupon };
}

// The offer shown in the floating bar at the bottom of public pages, if Ruth has one running.
export async function getBannerOffer() {
  if (!(await hasFeature('coupons')) || (await isSuspended())) return null;
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${COLUMNS} FROM coupon WHERE active = 1 AND showBanner = 1 AND forEveryone = 1 AND deletedAt IS NULL ORDER BY createdAt DESC`,
  );
  const coupon = rows.map(toCoupon).find((item) => isRunning(item));
  if (!coupon) return null;
  return {
    code: coupon.code,
    label: describeDiscount(coupon),
    text: coupon.bannerText || `${describeDiscount(coupon)} everything`,
    // Whether Ruth wrote the wording herself, so the home page can use it as the headline.
    custom: Boolean(coupon.bannerText),
    endsOn: coupon.endsOn,
  };
}

// ---- For Ruth's coupons page

export type CouponWithUses = Coupon & { uses: number; savedCents: number; clients: string[] };

export async function listCoupons(): Promise<CouponWithUses[]> {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${COLUMNS}, (SELECT COUNT(*) FROM shop_order o WHERE o.status = 'paid' AND o.couponCode = coupon.code) AS uses,
            (SELECT COALESCE(SUM(o.discountCents), 0) FROM shop_order o WHERE o.status = 'paid' AND o.couponCode = coupon.code) AS savedCents
       FROM coupon WHERE deletedAt IS NULL ORDER BY active DESC, createdAt DESC`,
  );
  const [clients] = await db().query<RowDataPacket[]>('SELECT couponId, email FROM coupon_client ORDER BY email');
  return rows.map((row) => ({
    ...toCoupon(row),
    uses: Number(row.uses),
    savedCents: Number(row.savedCents),
    clients: clients.filter((client) => client.couponId === row.id).map((client) => client.email as string),
  }));
}

// Everyone Ruth might give a coupon to: account holders and anyone who has paid for a booking,
// with how many visits they've had, so her regulars are easy to spot.
export async function listCouponClients() {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT email, MAX(name) AS name, SUM(visits) AS visits FROM (
       SELECT LOWER(email) AS email, name, 0 AS visits FROM \`user\` WHERE role <> 'admin' AND emailVerified = 1
       UNION ALL
       SELECT LOWER(clientEmail), clientName, 1 FROM booking WHERE status = 'confirmed'
     ) AS everyone GROUP BY email ORDER BY visits DESC, name`,
  );
  const vips = await vipEmails();
  // Ruth's VIPs first, then her regulars.
  return rows
    .map((row) => ({ email: row.email as string, name: row.name as string, visits: Number(row.visits), vip: vips.has(String(row.email)) }))
    .sort((a, b) => Number(b.vip) - Number(a.vip));
}

export type NewCoupon = Omit<Coupon, 'id' | 'active'> & { clients: string[] };

export async function createCoupon(coupon: NewCoupon) {
  const connection = await db().getConnection();
  try {
    await connection.beginTransaction();
    // A deleted coupon gives up its code for good once a new coupon wants it.
    await connection.query('DELETE FROM coupon WHERE code = ? AND deletedAt IS NOT NULL', [coupon.code]);
    const [existing] = await connection.query<RowDataPacket[]>('SELECT 1 FROM coupon WHERE code = ?', [coupon.code]);
    if (existing[0]) {
      await connection.rollback();
      return 'exists' as const;
    }
    const id = randomUUID();
    await connection.query(
      `INSERT INTO coupon (id, code, kind, value, forEveryone, startsOn, endsOn, maxUses, onePerClient, showBanner, bannerText)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        coupon.code,
        coupon.kind,
        coupon.value,
        coupon.forEveryone ? 1 : 0,
        coupon.startsOn,
        coupon.endsOn,
        coupon.maxUses,
        coupon.onePerClient ? 1 : 0,
        coupon.showBanner ? 1 : 0,
        coupon.bannerText,
      ],
    );
    for (const email of coupon.clients) {
      await connection.query('INSERT IGNORE INTO coupon_client (couponId, email) VALUES (?, ?)', [id, email]);
    }
    await connection.commit();
    return { id };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function setCouponActive(id: string, active: boolean) {
  await db().query('UPDATE coupon SET active = ? WHERE id = ?', [active ? 1 : 0, id]);
}

export async function setCouponBanner(id: string, showBanner: boolean) {
  await db().query('UPDATE coupon SET showBanner = ? WHERE id = ?', [showBanner ? 1 : 0, id]);
}

// Hidden, not removed, so Undo can bring it back. Orders that used it keep their record of the code.
export async function deleteCoupon(id: string) {
  await db().query('UPDATE coupon SET deletedAt = ? WHERE id = ? AND deletedAt IS NULL', [new Date(), id]);
}

export async function restoreCoupon(id: string) {
  const [result] = await db().query<import('mysql2/promise').ResultSetHeader>('UPDATE coupon SET deletedAt = NULL WHERE id = ?', [id]);
  return result.affectedRows === 1;
}

export async function getCouponCode(id: string) {
  const [rows] = await db().query<RowDataPacket[]>('SELECT code FROM coupon WHERE id = ?', [id]);
  return (rows[0]?.code as string | undefined) ?? null;
}

// ---- Emailing a coupon

export async function getCoupon(id: string) {
  const [rows] = await db().query<RowDataPacket[]>(`SELECT ${COLUMNS} FROM coupon WHERE id = ? AND deletedAt IS NULL`, [id]);
  if (!rows[0]) return null;
  const coupon = toCoupon(rows[0]);
  const [clients] = await db().query<RowDataPacket[]>('SELECT email FROM coupon_client WHERE couponId = ?', [id]);
  return { ...coupon, clients: clients.map((client) => client.email as string) };
}

// Everyone Ruth could email about this coupon, with whether they unsubscribed or were already emailed.
export async function listRecipients(couponId: string) {
  const [everyone, [optedOut], [emailed]] = await Promise.all([
    listCouponClients(),
    db().query<RowDataPacket[]>('SELECT email FROM email_optout'),
    db().query<RowDataPacket[]>('SELECT email FROM coupon_email WHERE couponId = ?', [couponId]),
  ]);
  const out = new Set(optedOut.map((row) => row.email as string));
  const sent = new Set(emailed.map((row) => row.email as string));
  return everyone.map((client) => ({ ...client, optedOut: out.has(client.email), emailed: sent.has(client.email) }));
}

export async function recordCouponEmails(couponId: string, emails: string[]) {
  for (const email of emails) {
    await db().query('INSERT INTO coupon_email (couponId, email, sentAt) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE sentAt = VALUES(sentAt)', [
      couponId,
      email,
      new Date(),
    ]);
  }
}
