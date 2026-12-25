import { randomUUID } from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { BOOKING_COLUMNS, type Booking, isOpenSlot, toBooking, toDb, withLock } from '@/lib/schedule';
import { addDays, addMinutes, APPOINTMENT_MINUTES, nowAtSalon, weekdayOf } from '@/lib/schedule-time';

// Server only. What Ruth's admin pages read and change, beyond booking itself.

export const PAYMENT_METHODS = ['cash', 'e-transfer', 'card', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const methodLabel: Record<string, string> = {
  cash: 'Cash',
  'e-transfer': 'E-transfer',
  card: 'Card',
  other: 'Other',
  none: 'Not paid yet',
};

const today = () => nowAtSalon().slice(0, 10);

// Monday of the week a date falls in.
export function weekStart(date = today()) {
  const weekday = weekdayOf(date);
  return addDays(date, weekday === 0 ? -6 : 1 - weekday);
}

export async function getBookingsBetween(from: string, to: string) {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${BOOKING_COLUMNS} FROM booking WHERE status = 'confirmed' AND startsAt >= ? AND startsAt < ? ORDER BY startsAt`,
    [toDb(`${from}T00:00`), toDb(`${to}T00:00`)],
  );
  return rows.map(toBooking);
}

// For the calendar: everything booked in the range, cancelled ones too, so Ruth can filter for them.
export async function getCalendarBookings(from: string, to: string) {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${BOOKING_COLUMNS} FROM booking WHERE status IN ('confirmed', 'cancelled') AND startsAt >= ? AND startsAt < ? ORDER BY startsAt`,
    [toDb(`${from}T00:00`), toDb(`${to}T00:00`)],
  );
  return rows.map(toBooking);
}

// The calendar's search box: a client's name, email, phone or style, newest first.
export async function searchBookings(query: string) {
  const like = `%${query.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
  const digits = query.replace(/\D/g, '');
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${BOOKING_COLUMNS} FROM booking WHERE status IN ('confirmed', 'cancelled')
       AND (clientName LIKE ? OR clientEmail LIKE ? OR styleLabel LIKE ?
            OR (? <> '' AND REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(clientPhone, ' ', ''), '-', ''), '(', ''), ')', ''), '+', '') LIKE ?))
     ORDER BY startsAt DESC LIMIT 60`,
    [like, like, like, digits.length >= 3 ? digits : '', `%${digits}%`],
  );
  return rows.map(toBooking);
}

export async function getBlockedBetween(from: string, to: string) {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT id, DATE_FORMAT(startsAt, '%Y-%m-%dT%H:%i') AS start, DATE_FORMAT(endsAt, '%Y-%m-%dT%H:%i') AS end, note
       FROM blocked_time WHERE startsAt < ? AND endsAt > ? ORDER BY startsAt`,
    [toDb(`${to}T00:00`), toDb(`${from}T00:00`)],
  );
  return rows as unknown as { id: string; start: string; end: string; note: string | null }[];
}

// ---- Dashboard numbers

const monthStart = () => `${today().slice(0, 7)}-01`;

export async function getDashboard() {
  const day = today();
  const [[counts], [money], [pickups], [requests]] = await Promise.all([
    db().query<RowDataPacket[]>(
      `SELECT
         SUM(DATE(startsAt) = ?) AS today,
         SUM(startsAt >= ? AND startsAt < ?) AS week,
         SUM(startsAt < ? AND outcome IS NULL) AS unmarked
       FROM booking WHERE status = 'confirmed'`,
      [day, toDb(`${weekStart(day)}T00:00`), toDb(`${addDays(weekStart(day), 7)}T00:00`), toDb(nowAtSalon())],
    ),
    db().query<RowDataPacket[]>(
      `SELECT
         COALESCE(SUM(CASE WHEN startsAt >= ? AND outcome IS NULL THEN totalCents - depositCents - onlinePaidCents - balancePaidCents END), 0) AS due
       FROM booking WHERE status = 'confirmed'`,
      [toDb(`${day}T00:00`)],
    ),
    db().query<RowDataPacket[]>(
      "SELECT COUNT(*) AS waiting FROM shop_order WHERE status = 'paid' AND productsCents > 0 AND pickedUpAt IS NULL",
    ),
    db().query<RowDataPacket[]>("SELECT COUNT(*) AS waiting FROM booking WHERE status = 'confirmed' AND requestedStart IS NOT NULL"),
  ]);
  const collected = await collectedBetween(monthStart(), addDays(day, 1));
  return {
    today: Number(counts[0].today ?? 0),
    week: Number(counts[0].week ?? 0),
    unmarked: Number(counts[0].unmarked ?? 0),
    balancesDue: Number(money[0].due ?? 0),
    pickups: Number(pickups[0].waiting ?? 0),
    requests: Number(requests[0].waiting ?? 0),
    collected,
  };
}

// Money actually received between two dates: deposits, products and balances paid at appointments.
async function collectedBetween(from: string, to: string) {
  const range = [toDb(`${from}T00:00`), toDb(`${to}T00:00`)];
  const [[orders], [manual], [balances], [online]] = await Promise.all([
    db().query<RowDataPacket[]>(
      "SELECT COALESCE(SUM(depositCents + productsCents), 0) AS cents FROM shop_order WHERE status = 'paid' AND createdAt >= ? AND createdAt < ?",
      range,
    ),
    db().query<RowDataPacket[]>(
      "SELECT COALESCE(SUM(depositCents), 0) AS cents FROM booking WHERE source = 'manual' AND status = 'confirmed' AND depositPaidAt >= ? AND depositPaidAt < ?",
      range,
    ),
    db().query<RowDataPacket[]>(
      "SELECT COALESCE(SUM(balancePaidCents), 0) AS cents FROM booking WHERE status = 'confirmed' AND balancePaidAt >= ? AND balancePaidAt < ?",
      range,
    ),
    db().query<RowDataPacket[]>(
      "SELECT COALESCE(SUM(cents), 0) AS cents FROM booking_payment WHERE status = 'paid' AND paidAt >= ? AND paidAt < ?",
      range,
    ),
  ]);
  return Number(orders[0].cents) + Number(manual[0].cents) + Number(balances[0].cents) + Number(online[0].cents);
}

export async function getProductsToCollect() {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT id, clientName, clientEmail, clientPhone, products, DATE_FORMAT(createdAt, '%Y-%m-%d') AS day
       FROM shop_order WHERE status = 'paid' AND productsCents > 0 AND pickedUpAt IS NULL ORDER BY createdAt`,
  );
  return rows.map((row) => ({ ...row, products: JSON.parse(row.products) })) as {
    id: string;
    clientName: string;
    clientEmail: string;
    clientPhone: string;
    day: string;
    products: { name: string; quantity: number }[];
  }[];
}

export async function setPickedUp(orderId: string, picked: boolean) {
  await db().query('UPDATE shop_order SET pickedUpAt = ? WHERE id = ?', [picked ? new Date() : null, orderId]);
}

// ---- Appointment outcomes and payments

export async function setOutcome(id: string, outcome: 'completed' | 'no-show' | null) {
  return withLock(async (connection) => {
    const [rows] = await connection.query<RowDataPacket[]>(`SELECT ${BOOKING_COLUMNS} FROM booking WHERE id = ?`, [id]);
    const booking = rows[0] ? toBooking(rows[0]) : null;
    if (!booking) return 'missing' as const;
    // A completed booking gave its time back. Holding it again needs that time to still be free.
    const reclaims = booking.outcome === 'completed' && outcome !== 'completed' && booking.end > nowAtSalon();
    if (reclaims && !(await isOpenSlot(connection, booking.start, { ignoreBookingId: id, anyTime: true }))) return 'taken' as const;
    await connection.query("UPDATE booking SET outcome = ? WHERE id = ? AND status = 'confirmed'", [outcome, id]);
    return 'ok' as const;
  });
}

// by: the name of whoever recorded it, such as "Ruth" or a team member.
export async function recordBalance(id: string, cents: number, method: string | null, by: string | null = null) {
  await db().query(
    "UPDATE booking SET balancePaidCents = ?, balanceMethod = ?, balancePaidAt = ?, balanceRecordedBy = ? WHERE id = ? AND status = 'confirmed'",
    [cents, method, cents > 0 ? new Date() : null, cents > 0 ? by : null, id],
  );
}

export type ManualBooking = {
  start: string;
  typeId: string;
  styleLabel: string;
  addOns: string[];
  totalCents: number;
  depositCents: number;
  depositMethod: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  notes: string;
  // The name of whoever booked it: Ruth or a team member.
  bookedBy?: string;
};

// A booking Ruth adds herself. It can go outside her usual hours, but never on top of another booking.
export async function createManualBooking(booking: ManualBooking) {
  return withLock(async (connection) => {
    if (!(await isOpenSlot(connection, booking.start, { anyTime: true }))) return 'taken' as const;
    const id = randomUUID();
    const [users] = await connection.query<RowDataPacket[]>('SELECT id FROM `user` WHERE LOWER(email) = ?', [booking.clientEmail]);
    await connection.query(
      `INSERT INTO booking (id, startsAt, endsAt, status, typeId, styleLabel, addOns, totalCents, depositCents, clientName,
         clientEmail, clientPhone, notes, userId, source, depositMethod, depositPaidAt, bookedBy)
       VALUES (?, ?, ?, 'confirmed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, ?)`,
      [
        id,
        toDb(booking.start),
        toDb(addMinutes(booking.start, APPOINTMENT_MINUTES)),
        booking.typeId,
        booking.styleLabel,
        JSON.stringify(booking.addOns),
        booking.totalCents,
        booking.depositCents,
        booking.clientName,
        booking.clientEmail,
        booking.clientPhone,
        booking.notes || null,
        users[0]?.id ?? null,
        booking.depositMethod,
        booking.depositCents > 0 ? new Date() : null,
        booking.bookedBy ?? null,
      ],
    );
    return { id };
  });
}

// Undo for a manual booking: removed entirely, since nobody paid online for it.
export async function deleteManualBooking(id: string) {
  const [result] = await db().query<ResultSetHeader>("DELETE FROM booking WHERE id = ? AND source = 'manual'", [id]);
  return result.affectedRows === 1;
}

// ---- Clients: everyone Ruth has dealt with, by email, account or not

export type ClientSummary = {
  email: string;
  name: string;
  phone: string;
  hasAccount: boolean;
  visits: number;
  lastVisit: string | null;
  nextVisit: string | null;
  spentCents: number;
  noShows: number;
  optedOut: boolean;
  vip: boolean;
};

// Ruth's VIP tags. Read on their own, so the client list still works before client-tags.sql is imported.
export async function vipEmails() {
  try {
    const [rows] = await db().query<RowDataPacket[]>('SELECT email FROM client_tag WHERE vip = 1');
    return new Set(rows.map((row) => String(row.email)));
  } catch {
    return new Set<string>();
  }
}

export async function setVip(email: string, vip: boolean) {
  await db().query(
    'INSERT INTO client_tag (email, vip, updatedAt) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE vip = VALUES(vip), updatedAt = VALUES(updatedAt)',
    [email.toLowerCase(), vip ? 1 : 0, new Date()],
  );
}

export async function listClients(search: string) {
  const now = toDb(nowAtSalon());
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT everyone.email,
            COALESCE(MAX(u.name), MAX(b.clientName), MAX(o.clientName)) AS name,
            COALESCE(MAX(u.phone), MAX(b.clientPhone), MAX(o.clientPhone)) AS phone,
            MAX(u.id) IS NOT NULL AS hasAccount,
            (SELECT COUNT(*) FROM booking x WHERE LOWER(x.clientEmail) = everyone.email AND x.status = 'confirmed' AND x.startsAt < ? AND COALESCE(x.outcome, '') <> 'no-show') AS visits,
            (SELECT COUNT(*) FROM booking x WHERE LOWER(x.clientEmail) = everyone.email AND x.outcome = 'no-show') AS noShows,
            (SELECT DATE_FORMAT(MAX(startsAt), '%Y-%m-%d') FROM booking x WHERE LOWER(x.clientEmail) = everyone.email AND x.status = 'confirmed' AND x.startsAt < ?) AS lastVisit,
            (SELECT DATE_FORMAT(MIN(startsAt), '%Y-%m-%dT%H:%i') FROM booking x WHERE LOWER(x.clientEmail) = everyone.email AND x.status = 'confirmed' AND x.startsAt >= ?) AS nextVisit,
            (SELECT COALESCE(SUM(depositCents + onlinePaidCents + balancePaidCents), 0) FROM booking x WHERE LOWER(x.clientEmail) = everyone.email AND x.status = 'confirmed')
              + (SELECT COALESCE(SUM(productsCents), 0) FROM shop_order y WHERE LOWER(y.clientEmail) = everyone.email AND y.status = 'paid') AS spentCents,
            EXISTS (SELECT 1 FROM email_optout z WHERE z.email = everyone.email) AS optedOut
       FROM (
         SELECT LOWER(email) AS email FROM \`user\` WHERE role <> 'admin'
         UNION SELECT LOWER(clientEmail) FROM booking WHERE status = 'confirmed'
         UNION SELECT LOWER(clientEmail) FROM shop_order WHERE status = 'paid'
       ) AS everyone
       LEFT JOIN \`user\` u ON LOWER(u.email) = everyone.email
       LEFT JOIN booking b ON LOWER(b.clientEmail) = everyone.email AND b.status = 'confirmed'
       LEFT JOIN shop_order o ON LOWER(o.clientEmail) = everyone.email AND o.status = 'paid'
       GROUP BY everyone.email
       HAVING ? = '' OR name LIKE ? OR everyone.email LIKE ? OR phone LIKE ?
       ORDER BY nextVisit IS NULL, nextVisit, lastVisit DESC, name
       LIMIT 2000`,
    [now, now, now, search, `%${search}%`, `%${search}%`, `%${search}%`],
  );
  const vips = await vipEmails();
  return rows.map((row) => ({
    vip: vips.has(String(row.email)),
    ...row,
    hasAccount: Boolean(row.hasAccount),
    optedOut: Boolean(row.optedOut),
    visits: Number(row.visits),
    noShows: Number(row.noShows),
    spentCents: Number(row.spentCents),
  })) as unknown as ClientSummary[];
}

export async function getClient(email: string) {
  const [[users], [bookings], [orders], [notes], [optout]] = await Promise.all([
    db().query<RowDataPacket[]>('SELECT id, name, email, phone, hairNotes, emailVerified, createdAt FROM `user` WHERE LOWER(email) = ?', [email]),
    db().query<RowDataPacket[]>(
      `SELECT ${BOOKING_COLUMNS} FROM booking WHERE LOWER(clientEmail) = ? AND status IN ('confirmed', 'cancelled') ORDER BY startsAt DESC LIMIT 60`,
      [email],
    ),
    db().query<RowDataPacket[]>(
      `SELECT id, products, productsCents, DATE_FORMAT(createdAt, '%Y-%m-%d') AS day, pickedUpAt IS NOT NULL AS pickedUp, clientName, clientPhone
         FROM shop_order WHERE LOWER(clientEmail) = ? AND status = 'paid' AND productsCents > 0 ORDER BY createdAt DESC`,
      [email],
    ),
    db().query<RowDataPacket[]>(
      'SELECT id, body, createdAt FROM client_note WHERE email = ? AND deletedAt IS NULL ORDER BY createdAt DESC',
      [email],
    ),
    db().query<RowDataPacket[]>('SELECT 1 FROM email_optout WHERE email = ?', [email]),
  ]);
  const user = users[0] as
    | { id: string; name: string; email: string; phone: string | null; hairNotes: string | null; emailVerified: number; createdAt: Date }
    | undefined;
  const visits = bookings.map(toBooking);
  // Someone who has only joined the waitlist is still a client, so their name links somewhere.
  let waiting: RowDataPacket | undefined;
  if (!user && visits.length === 0 && orders.length === 0) {
    try {
      const [rows] = await db().query<RowDataPacket[]>(
        'SELECT clientName, clientPhone FROM waitlist WHERE LOWER(clientEmail) = ? ORDER BY createdAt DESC LIMIT 1',
        [email],
      );
      waiting = rows[0];
    } catch {
      // No waitlist table yet.
    }
    if (!waiting) return null;
  }
  return {
    email,
    name: user?.name ?? visits[0]?.clientName ?? (orders[0]?.clientName as string) ?? (waiting?.clientName as string),
    phone: user?.phone || visits[0]?.clientPhone || (orders[0]?.clientPhone as string) || (waiting?.clientPhone as string) || '',
    user: user ?? null,
    bookings: visits,
    orders: orders.map((row) => ({ ...row, products: JSON.parse(row.products), pickedUp: Boolean(row.pickedUp) })) as {
      id: string;
      products: { name: string; quantity: number }[];
      productsCents: number;
      day: string;
      pickedUp: boolean;
    }[],
    notes: notes as { id: string; body: string; createdAt: Date }[],
    optedOut: optout.length > 0,
    vip: (await vipEmails()).has(email),
  };
}

// ---- Payments: every amount that came in, newest first, for one month

export type Payment = {
  key: string;
  date: string;
  clientName: string;
  clientEmail: string;
  what: string;
  cents: number;
  method: string;
  kind: 'deposit' | 'balance' | 'products';
  bookingId: string | null;
  stripeSessionId: string | null;
};

export async function getPayments(month: string) {
  const from = toDb(`${month}-01T00:00`);
  const next = new Date(`${month}-01T12:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const to = toDb(`${next.toISOString().slice(0, 7)}-01T00:00`);
  const [[orders], [manual], [balances], [online]] = await Promise.all([
    db().query<RowDataPacket[]>(
      `SELECT o.id, DATE_FORMAT(o.createdAt, '%Y-%m-%d') AS date, o.clientName, o.clientEmail, o.depositCents, o.productsCents,
              o.products, o.bookingIds, o.stripeSessionId
         FROM shop_order o WHERE o.status = 'paid' AND o.createdAt >= ? AND o.createdAt < ?`,
      [from, to],
    ),
    db().query<RowDataPacket[]>(
      `SELECT id, DATE_FORMAT(depositPaidAt, '%Y-%m-%d') AS date, clientName, clientEmail, styleLabel, depositCents, depositMethod
         FROM booking WHERE source = 'manual' AND status = 'confirmed' AND depositCents > 0 AND depositPaidAt >= ? AND depositPaidAt < ?`,
      [from, to],
    ),
    db().query<RowDataPacket[]>(
      `SELECT id, DATE_FORMAT(balancePaidAt, '%Y-%m-%d') AS date, clientName, clientEmail, styleLabel, balancePaidCents, balanceMethod
         FROM booking WHERE status = 'confirmed' AND balancePaidCents > 0 AND balancePaidAt >= ? AND balancePaidAt < ?`,
      [from, to],
    ),
    // Paid online after booking, such as the difference after a client changed their style.
    db().query<RowDataPacket[]>(
      `SELECT p.stripeSessionId, p.bookingId, DATE_FORMAT(p.paidAt, '%Y-%m-%d') AS date, p.cents, b.clientName, b.clientEmail, b.styleLabel
         FROM booking_payment p JOIN booking b ON b.id = p.bookingId WHERE p.status = 'paid' AND p.paidAt >= ? AND p.paidAt < ?`,
      [from, to],
    ),
  ]);

  const payments: Payment[] = [];
  for (const row of online) {
    payments.push({
      key: `o-${row.stripeSessionId}`,
      date: row.date,
      clientName: row.clientName,
      clientEmail: row.clientEmail,
      what: `Balance paid online: ${row.styleLabel}`,
      cents: Number(row.cents),
      method: 'card',
      kind: 'balance',
      bookingId: row.bookingId,
      stripeSessionId: row.stripeSessionId,
    });
  }
  for (const order of orders) {
    const bookingIds: string[] = JSON.parse(order.bookingIds);
    if (order.depositCents > 0) {
      const [rows] = await db().query<RowDataPacket[]>('SELECT styleLabel FROM booking WHERE id IN (?)', [bookingIds.length ? bookingIds : ['']]);
      payments.push({
        key: `d-${order.id}`,
        date: order.date,
        clientName: order.clientName,
        clientEmail: order.clientEmail,
        what: `Deposit: ${rows.map((row) => row.styleLabel).join(', ')}`,
        cents: order.depositCents,
        method: 'card',
        kind: 'deposit',
        bookingId: bookingIds[0] ?? null,
        stripeSessionId: order.stripeSessionId,
      });
    }
    if (order.productsCents > 0) {
      const products: { name: string; quantity: number }[] = JSON.parse(order.products);
      payments.push({
        key: `p-${order.id}`,
        date: order.date,
        clientName: order.clientName,
        clientEmail: order.clientEmail,
        what: products.map((product) => `${product.quantity} × ${product.name}`).join(', '),
        cents: order.productsCents,
        method: 'card',
        kind: 'products',
        bookingId: null,
        stripeSessionId: order.stripeSessionId,
      });
    }
  }
  for (const row of manual) {
    payments.push({
      key: `m-${row.id}`,
      date: row.date,
      clientName: row.clientName,
      clientEmail: row.clientEmail,
      what: `Deposit: ${row.styleLabel}`,
      cents: row.depositCents,
      method: row.depositMethod,
      kind: 'deposit',
      bookingId: row.id,
      stripeSessionId: null,
    });
  }
  for (const row of balances) {
    payments.push({
      key: `b-${row.id}`,
      date: row.date,
      clientName: row.clientName,
      clientEmail: row.clientEmail,
      what: `Balance: ${row.styleLabel}`,
      cents: row.balancePaidCents,
      method: row.balanceMethod ?? 'other',
      kind: 'balance',
      bookingId: row.id,
      stripeSessionId: null,
    });
  }
  payments.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return payments;
}

// Balances still to collect: appointments from today on, plus past ones Ruth hasn't marked paid.
export async function getBalancesDue() {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${BOOKING_COLUMNS} FROM booking
       WHERE status = 'confirmed' AND COALESCE(outcome, '') <> 'no-show' AND totalCents - depositCents - onlinePaidCents - balancePaidCents > 0
       ORDER BY startsAt LIMIT 100`,
  );
  return rows.map(toBooking);
}

export const balanceLeft = (booking: Booking) => Math.max(booking.totalCents - booking.depositCents - booking.onlinePaidCents - booking.balancePaidCents, 0);
