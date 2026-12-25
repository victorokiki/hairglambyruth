import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { type Bookable, findBookable, MAX_STYLES, priceVisit } from '@/data/services';
import { applyCoupon, type CouponTerms } from '@/lib/coupon-math';
import { db } from '@/lib/db';
import { type Booking, getBooking } from '@/lib/schedule';
import { nowAtSalon } from '@/lib/schedule-time';

// Server only. A client changing the style on an upcoming booking, and paying what's left online.

export type StyleBlock = 'cancelled' | 'done' | 'started';

// A visit that happened, or was marked by Ruth, keeps the style it had.
export function styleBlock(booking: Booking, now = nowAtSalon()): StyleBlock | null {
  if (booking.status !== 'confirmed') return 'cancelled';
  if (booking.outcome) return 'done';
  if (booking.start <= now) return 'started';
  return null;
}

// What the visit was before a change, so Undo can put it back exactly.
export type StyleSnapshot = Pick<Booking, 'typeId' | 'styleLabel' | 'addOns' | 'totalCents' | 'discountCents'>;

export const snapshotOf = (booking: Booking): StyleSnapshot => ({
  typeId: booking.typeId,
  styleLabel: booking.styleLabel,
  addOns: booking.addOns,
  totalCents: booking.totalCents,
  discountCents: booking.discountCents,
});

// The code a booking was paid with keeps applying to the new style. It was already redeemed,
// so it isn't checked again for dates or limits.
export async function couponTerms(code: string | null): Promise<CouponTerms | null> {
  if (!code) return null;
  const [rows] = await db().query<RowDataPacket[]>('SELECT code, kind, value FROM coupon WHERE code = ?', [code]);
  return (rows[0] as unknown as CouponTerms) ?? null;
}

// Prices a new choice from Ruth's current list. Anything not listed, or hidden, is refused.
export async function priceChange(booking: Booking, styleIds: string[], extraNames: string[]) {
  if (styleIds.length === 0 || styleIds.length > MAX_STYLES || new Set(styleIds).size !== styleIds.length) return null;
  const services: Bookable[] = [];
  for (const id of styleIds) {
    const service = findBookable(id);
    if (!service) return null;
    services.push(service);
  }
  const { addOns, total } = priceVisit(services, extraNames);
  const coupon = await couponTerms(booking.couponCode);
  const priced = coupon ? applyCoupon(total * 100, 0, coupon) : null;
  return {
    typeId: styleIds[0],
    styleLabel: services.map((service) => service.label).join(' + '),
    addOns,
    totalCents: priced ? priced.visitTotal : total * 100,
    discountCents: priced ? priced.visitOff : 0,
  } satisfies StyleSnapshot;
}

export async function saveStyle(id: string, style: StyleSnapshot, changedAt: Date | null) {
  const [result] = await db().query<ResultSetHeader>(
    `UPDATE booking SET typeId = ?, styleLabel = ?, addOns = ?, totalCents = ?, discountCents = ?, styleChangedAt = ?
       WHERE id = ? AND status = 'confirmed' AND outcome IS NULL`,
    [style.typeId, style.styleLabel, JSON.stringify(style.addOns), style.totalCents, style.discountCents, changedAt, id],
  );
  return result.affectedRows === 1;
}

// ---- Paying what's left online

export async function startBalancePayment(bookingId: string, sessionId: string, cents: number) {
  await db().query('INSERT INTO booking_payment (stripeSessionId, bookingId, cents) VALUES (?, ?, ?)', [sessionId, bookingId, cents]);
}

// Stripe can send the same event twice, so only the first one moves the money onto the booking.
export async function recordBalancePayment(sessionId: string) {
  const connection = await db().getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query<RowDataPacket[]>(
      "SELECT bookingId, cents FROM booking_payment WHERE stripeSessionId = ? AND status = 'pending' FOR UPDATE",
      [sessionId],
    );
    const payment = rows[0];
    if (!payment) {
      await connection.rollback();
      return null;
    }
    await connection.query("UPDATE booking_payment SET status = 'paid', paidAt = ? WHERE stripeSessionId = ?", [new Date(), sessionId]);
    await connection.query('UPDATE booking SET onlinePaidCents = onlinePaidCents + ? WHERE id = ?', [payment.cents, payment.bookingId]);
    await connection.commit();
    return getBooking(payment.bookingId as string);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function dropBalancePayment(sessionId: string) {
  await db().query("DELETE FROM booking_payment WHERE stripeSessionId = ? AND status = 'pending'", [sessionId]);
}
