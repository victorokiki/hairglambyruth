import { randomUUID } from 'node:crypto';
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { getFreshSettings as getSettings, rulesOf } from '@/lib/settings';
import {
  addDays,
  addMinutes,
  APPOINTMENT_MINUTES,
  type Busy,
  type DayHours,
  isTaken,
  nowAtSalon,
  rescheduleBlock,
  slotsForDay,
  weekdayOf,
} from '@/lib/schedule-time';

// Server only. Every change to the calendar locks one row first, so two clients can't take one time.

// One minute longer than Stripe's shortest payment page, so a time can't be released while someone pays.
const HOLD_MINUTES = 31;
const TO_LOCAL = "DATE_FORMAT(%, '%Y-%m-%dT%H:%i')";
const local = (column: string) => TO_LOCAL.replace('%', column);
const toDb = (value: string) => `${value.replace('T', ' ')}:00`;

type Queryable = Pool | PoolConnection;

export type Booking = {
  id: string;
  start: string;
  end: string;
  status: 'held' | 'confirmed' | 'cancelled';
  typeId: string;
  styleLabel: string;
  addOns: string[];
  totalCents: number;
  depositCents: number;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  notes: string | null;
  stripeSessionId: string | null;
  userId: string | null;
  rescheduleCount: number;
  // A time the client asked to move to, waiting for Ruth.
  requestedStart: string | null;
  // The code used, and how much it took off totalCents, which is already the discounted price.
  couponCode: string | null;
  discountCents: number;
  outcome: 'completed' | 'no-show' | null;
  balancePaidCents: number;
  balanceMethod: string | null;
  source: 'website' | 'manual';
  depositMethod: string;
  // Paid online after booking, such as the difference after changing the style.
  onlinePaidCents: number;
  // When the client last changed the style themselves.
  styleChangedAt: string | null;
  // Who recorded the payment at the appointment, and who booked it from the admin.
  balanceRecordedBy: string | null;
  bookedBy: string | null;
};

const BOOKING_COLUMNS = `id, ${local('startsAt')} AS start, ${local('endsAt')} AS end, status, typeId, styleLabel, addOns,
  totalCents, depositCents, clientName, clientEmail, clientPhone, notes, stripeSessionId, userId, rescheduleCount,
  ${local('requestedStart')} AS requestedStart, couponCode, discountCents,
  outcome, balancePaidCents, balanceMethod, source, depositMethod, onlinePaidCents, ${local('styleChangedAt')} AS styleChangedAt, balanceRecordedBy, bookedBy`;

const toBooking = (row: RowDataPacket) => ({ ...row, addOns: JSON.parse(row.addOns) }) as unknown as Booking;

export async function getWorkingHours(connection: Queryable = db()) {
  const [rows] = await connection.query<RowDataPacket[]>('SELECT * FROM `working_hours`');
  const hours = new Map<number, DayHours>();
  for (const row of rows) {
    hours.set(row.weekday, { isOpen: Boolean(row.isOpen), startTimes: String(row.startTimes).split(',').filter(Boolean) });
  }
  return hours;
}

// Times held for someone on the waitlist while their offer is open. Ruth's own changes skip them
// (offers: false), and the person an offer is for doesn't count their own (offerFor). Kept apart from
// the main query, so the site still books if the waitlist table hasn't been imported yet.
async function getOffers(from: string, to: string, connection: Queryable, offerFor?: string) {
  try {
    const [rows] = await connection.query<RowDataPacket[]>(
      `SELECT ${local('offeredStart')} AS start, ${local('DATE_ADD(offeredStart, INTERVAL ? MINUTE)')} AS end FROM waitlist
         WHERE status = 'offered' AND offerExpiresAt > ? AND offeredStart < ? AND offeredStart > DATE_SUB(?, INTERVAL ? MINUTE)
           AND (? IS NULL OR clientEmail <> ?)`,
      [APPOINTMENT_MINUTES, new Date(), toDb(to), toDb(from), APPOINTMENT_MINUTES, offerFor ?? null, offerFor ?? null],
    );
    return rows as unknown as Busy[];
  } catch {
    return [];
  }
}

// Completed appointments don't count: once Ruth marks one done, early or ahead of its day, the rest of
// its time is free for someone else.
async function getBusy(
  from: string,
  to: string,
  connection: Queryable,
  ignoreBookingId?: string,
  ignoreEmail?: string,
  options: { offers?: boolean; offerFor?: string } = {},
) {
  const offers = options.offers === false ? [] : await getOffers(from, to, connection, options.offerFor ?? ignoreEmail);
  const [rows] = await connection.query<RowDataPacket[]>(
    `SELECT ${local('startsAt')} AS start, ${local('endsAt')} AS end FROM booking
       WHERE startsAt < ? AND endsAt > ?
         AND ((status = 'confirmed' AND (outcome IS NULL OR outcome <> 'completed')) OR (status = 'held' AND holdExpiresAt > ?))
         AND (? IS NULL OR id <> ?)
         AND (? IS NULL OR status <> 'held' OR clientEmail <> ?)
     UNION ALL
     SELECT ${local('startsAt')}, ${local('endsAt')} FROM blocked_time WHERE startsAt < ? AND endsAt > ?`,
    [
      toDb(to),
      toDb(from),
      new Date(),
      ignoreBookingId ?? null,
      ignoreBookingId ?? null,
      ignoreEmail ?? null,
      ignoreEmail ?? null,
      toDb(to),
      toDb(from),
    ],
  );
  return [...(rows as unknown as Busy[]), ...offers];
}

// Every open time in the booking window, grouped by day. offerFor is the email of someone claiming a
// waitlist offer, so the time held for them shows as open to them.
export async function getOpenDays(offerFor?: string) {
  return (await getDays(offerFor)).days;
}

// The open days, and the working days already full, where a client can join the waitlist. A day only
// counts as full if bookings filled it: times past the notice period or blocked off by Ruth don't count.
export async function getDays(offerFor?: string, options: { offers?: boolean; connection?: Queryable } = {}) {
  const connection = options.connection ?? db();
  const now = nowAtSalon();
  const settings = await getSettings();
  const earliest = addMinutes(now, settings.minNoticeHours * 60);
  const first = now.slice(0, 10);
  const last = addDays(first, settings.bookAheadDays);
  const [hours, busy, [blocked]] = await Promise.all([
    getWorkingHours(connection),
    getBusy(`${first}T00:00`, `${last}T23:59`, connection, undefined, undefined, { offers: options.offers, offerFor }),
    connection.query<RowDataPacket[]>(`SELECT ${local('startsAt')} AS start, ${local('endsAt')} AS end FROM blocked_time WHERE startsAt < ? AND endsAt > ?`, [
      toDb(`${last}T23:59`),
      toDb(`${first}T00:00`),
    ]),
  ]);

  const days: { date: string; slots: string[] }[] = [];
  const full: string[] = [];
  for (let date = first; date <= last; date = addDays(date, 1)) {
    const dayHours = hours.get(weekdayOf(date));
    const slots = slotsForDay({ date, hours: dayHours, busy, earliest });
    if (slots.length) days.push({ date, slots });
    // Full means booked up, not time off: Ruth's blocked times don't make a day joinable.
    else if (slotsForDay({ date, hours: dayHours, busy: blocked as unknown as Busy[], earliest }).length) full.push(date);
  }
  return { days, full };
}

async function withLock<T>(run: (connection: PoolConnection) => Promise<T>) {
  const connection = await db().getConnection();
  try {
    await connection.beginTransaction();
    await connection.query('SELECT id FROM schedule_lock WHERE id = 1 FOR UPDATE');
    const result = await run(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function isOpenSlot(
  connection: PoolConnection,
  start: string,
  options: { ignoreBookingId?: string; ignoreEmail?: string; anyTime?: boolean } = {},
) {
  const date = start.slice(0, 10);
  const end = `${date}T23:59`;
  const busy = await getBusy(addMinutes(`${date}T00:00`, -1440), addMinutes(end, 1440), connection, options.ignoreBookingId, options.ignoreEmail, {
    offers: !options.anyTime,
  });
  if (options.anyTime) {
    return !isTaken(start, busy);
  }
  const now = nowAtSalon();
  const settings = await getSettings();
  if (date > addDays(now.slice(0, 10), settings.bookAheadDays)) return false;
  const hours = await getWorkingHours(connection);
  return slotsForDay({
    date,
    hours: hours.get(weekdayOf(date)),
    busy,
    earliest: addMinutes(now, settings.minNoticeHours * 60),
  }).includes(start);
}

export async function getBooking(id: string) {
  const [rows] = await db().query<RowDataPacket[]>(`SELECT ${BOOKING_COLUMNS} FROM booking WHERE id = ?`, [id]);
  return rows[0] ? toBooking(rows[0]) : null;
}

export type OrderProduct = { id: string; name: string; quantity: number; priceCents: number };

export type Order = {
  id: string;
  status: 'pending' | 'paid' | 'cancelled';
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  notes: string | null;
  products: OrderProduct[];
  bookingIds: string[];
  productsCents: number;
  depositCents: number;
  stripeSessionId: string | null;
  couponCode: string | null;
  discountCents: number;
};

export type NewOrder = {
  bookings: {
    start: string;
    typeId: string;
    styleLabel: string;
    addOns: string[];
    totalCents: number;
    depositCents: number;
    discountCents: number;
  }[];
  products: OrderProduct[];
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  notes: string;
  userId: string | null;
  couponCode: string | null;
  // Taken off the products. Each booking carries its own discount.
  productsDiscountCents: number;
};

const ORDER_COLUMNS =
  'id, status, clientName, clientEmail, clientPhone, notes, products, bookingIds, productsCents, depositCents, stripeSessionId, couponCode, discountCents';

const toOrder = (row: RowDataPacket) =>
  ({ ...row, products: JSON.parse(row.products), bookingIds: JSON.parse(row.bookingIds) }) as unknown as Order;

async function bookingsOf(order: Order, connection: Queryable = db()) {
  if (order.bookingIds.length === 0) return [];
  const [rows] = await connection.query<RowDataPacket[]>(`SELECT ${BOOKING_COLUMNS} FROM booking WHERE id IN (?) ORDER BY startsAt`, [
    order.bookingIds,
  ]);
  return rows.map(toBooking);
}

// Keeps every chosen time for this client while they pay, all or nothing. Returns the first time that
// has gone, if any. Their own earlier unpaid holds don't count against them, so using the back button
// can't lock them out, and those earlier attempts are cancelled so they can't pay twice.
export async function holdOrder(order: NewOrder) {
  return withLock<{ taken: string } | { id: string; replacedSessions: string[] }>(async (connection) => {
    const chosen: Busy[] = [];
    for (const booking of order.bookings) {
      const open = await isOpenSlot(connection, booking.start, { ignoreEmail: order.clientEmail });
      if (!open || isTaken(booking.start, chosen)) return { taken: booking.start };
      chosen.push({ start: booking.start, end: addMinutes(booking.start, APPOINTMENT_MINUTES) });
    }

    const [previous] = await connection.query<RowDataPacket[]>(
      "SELECT stripeSessionId FROM shop_order WHERE clientEmail = ? AND status = 'pending'",
      [order.clientEmail],
    );
    await connection.query("UPDATE shop_order SET status = 'cancelled' WHERE clientEmail = ? AND status = 'pending'", [order.clientEmail]);
    await connection.query("UPDATE booking SET status = 'cancelled', holdExpiresAt = NULL WHERE clientEmail = ? AND status = 'held'", [
      order.clientEmail,
    ]);

    const bookingIds: string[] = [];
    for (const booking of order.bookings) {
      const id = randomUUID();
      bookingIds.push(id);
      await connection.query(
        `INSERT INTO booking (id, startsAt, endsAt, status, holdExpiresAt, typeId, styleLabel, addOns, totalCents,
           depositCents, clientName, clientEmail, clientPhone, notes, userId, couponCode, discountCents)
         VALUES (?, ?, ?, 'held', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          toDb(booking.start),
          toDb(addMinutes(booking.start, APPOINTMENT_MINUTES)),
          new Date(Date.now() + HOLD_MINUTES * 60_000),
          booking.typeId,
          booking.styleLabel,
          JSON.stringify(booking.addOns),
          booking.totalCents,
          booking.depositCents,
          order.clientName,
          order.clientEmail,
          order.clientPhone,
          order.notes || null,
          order.userId,
          booking.discountCents ? order.couponCode : null,
          booking.discountCents,
        ],
      );
    }

    const id = randomUUID();
    await connection.query(
      `INSERT INTO shop_order (id, status, clientName, clientEmail, clientPhone, notes, products, bookingIds, productsCents, depositCents, userId,
         couponCode, discountCents, termsAcceptedAt)
       VALUES (?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(3))`,
      [
        id,
        order.clientName,
        order.clientEmail,
        order.clientPhone,
        order.notes || null,
        JSON.stringify(order.products),
        JSON.stringify(bookingIds),
        order.products.reduce((sum, product) => sum + product.priceCents * product.quantity, 0) - order.productsDiscountCents,
        order.bookings.reduce((sum, booking) => sum + booking.depositCents, 0),
        order.userId,
        order.couponCode,
        order.productsDiscountCents + order.bookings.reduce((sum, booking) => sum + booking.discountCents, 0),
      ],
    );
    return { id, replacedSessions: previous.map((row) => row.stripeSessionId as string | null).filter(Boolean) as string[] };
  });
}

export async function attachOrderSession(id: string, sessionId: string) {
  await db().query('UPDATE shop_order SET stripeSessionId = ? WHERE id = ?', [sessionId, id]);
}

export async function getOrder(id: string) {
  const [rows] = await db().query<RowDataPacket[]>(`SELECT ${ORDER_COLUMNS} FROM shop_order WHERE id = ?`, [id]);
  return rows[0] ? toOrder(rows[0]) : null;
}

export async function getOrderBySession(sessionId: string) {
  const [rows] = await db().query<RowDataPacket[]>(`SELECT ${ORDER_COLUMNS} FROM shop_order WHERE stripeSessionId = ?`, [sessionId]);
  if (!rows[0]) return null;
  const order = toOrder(rows[0]);
  return { order, bookings: await bookingsOf(order) };
}

export async function releaseOrder(id: string) {
  const order = await getOrder(id);
  if (!order || order.status !== 'pending') return;
  await db().query("UPDATE shop_order SET status = 'cancelled' WHERE id = ? AND status = 'pending'", [id]);
  if (order.bookingIds.length) {
    await db().query("UPDATE booking SET status = 'cancelled', holdExpiresAt = NULL WHERE id IN (?) AND status = 'held'", [order.bookingIds]);
  }
}

// Some payment methods take days to clear, so the times stay held until they do.
export async function extendOrderHold(sessionId: string) {
  const found = await getOrderBySession(sessionId);
  if (!found || found.order.bookingIds.length === 0) return;
  await db().query("UPDATE booking SET holdExpiresAt = ? WHERE id IN (?) AND status = 'held'", [
    new Date(Date.now() + 7 * 86_400_000),
    found.order.bookingIds,
  ]);
}

// Called by both the Stripe webhook and the thank-you page, so it's safe to run twice.
// Once an order is paid it never touches its bookings again, so a reload can't undo Ruth cancelling one.
export async function confirmPaidOrder(sessionId: string) {
  return withLock(async (connection) => {
    const [rows] = await connection.query<RowDataPacket[]>(`SELECT ${ORDER_COLUMNS} FROM shop_order WHERE stripeSessionId = ?`, [sessionId]);
    if (!rows[0]) return null;
    const order = toOrder(rows[0]);
    const bookings = await bookingsOf(order, connection);
    if (order.status === 'paid') {
      return { order, bookings, conflicts: bookings.filter((booking) => booking.status === 'cancelled') };
    }

    const conflicts: Booking[] = [];
    const confirmed: Booking[] = [];
    for (const booking of bookings) {
      // They paid after their hold was released. Keep the booking if the time is still free.
      if (booking.status === 'cancelled' && !(await isOpenSlot(connection, booking.start, { ignoreBookingId: booking.id, anyTime: true }))) {
        conflicts.push(booking);
        confirmed.push(booking);
        continue;
      }
      await connection.query<ResultSetHeader>("UPDATE booking SET status = 'confirmed', holdExpiresAt = NULL WHERE id = ?", [booking.id]);
      confirmed.push({ ...booking, status: 'confirmed' });
    }
    await connection.query("UPDATE shop_order SET status = 'paid' WHERE id = ?", [order.id]);
    return { order: { ...order, status: 'paid' as const }, bookings: confirmed, conflicts };
  });
}

// For Ruth's schedule page: recent paid orders that include products.
export async function getProductOrders() {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${ORDER_COLUMNS} FROM shop_order WHERE status = 'paid' AND productsCents > 0 ORDER BY createdAt DESC LIMIT 25`,
  );
  return rows.map(toOrder);
}

// For Ruth's schedule page.
export async function getUpcomingBookings() {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${BOOKING_COLUMNS} FROM booking WHERE status = 'confirmed' AND endsAt >= ? ORDER BY startsAt`,
    [toDb(nowAtSalon())],
  );
  return rows.map(toBooking);
}

// For the client's dashboard: bookings made while signed in, or with the same email address.
export async function getClientBookings(userId: string, email: string) {
  const now = toDb(nowAtSalon());
  const [upcoming] = await db().query<RowDataPacket[]>(
    `SELECT ${BOOKING_COLUMNS} FROM booking
       WHERE status = 'confirmed' AND endsAt >= ? AND (userId = ? OR clientEmail = ?) ORDER BY startsAt`,
    [now, userId, email],
  );
  const [past] = await db().query<RowDataPacket[]>(
    `SELECT ${BOOKING_COLUMNS} FROM booking
       WHERE status = 'confirmed' AND endsAt < ? AND (userId = ? OR clientEmail = ?) ORDER BY startsAt DESC LIMIT 12`,
    [now, userId, email],
  );
  return { upcoming: upcoming.map(toBooking), past: past.map(toBooking) };
}

export type ClientOrder = Order & { createdAt: string };

export async function getClientOrders(userId: string, email: string) {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${ORDER_COLUMNS}, DATE_FORMAT(createdAt, '%Y-%m-%dT%H:%i') AS createdAt FROM shop_order
       WHERE status = 'paid' AND productsCents > 0 AND (userId = ? OR clientEmail = ?) ORDER BY createdAt DESC LIMIT 12`,
    [userId, email],
  );
  return rows.map((row) => ({ ...toOrder(row), createdAt: row.createdAt as string })) as ClientOrder[];
}

export { BOOKING_COLUMNS, toBooking, toDb, withLock, isOpenSlot };

// After anything that frees or takes a time, the waitlist offers what opened and withdraws offers for
// times that are gone. A problem there never stops the change itself.
export async function scheduleChanged() {
  try {
    const { runWaitlist } = await import('@/lib/waitlist');
    await runWaitlist();
  } catch (error) {
    console.error('Could not update the waitlist.', error);
  }
}

// A client asking to move their booking. Nothing moves and no time is held: the booking keeps its time
// until Ruth approves, and the asked-for time stays open to new clients in the meantime.
export async function requestReschedule(id: string, start: string) {
  return withLock(async (connection) => {
    const [rows] = await connection.query<RowDataPacket[]>(`SELECT ${BOOKING_COLUMNS} FROM booking WHERE id = ?`, [id]);
    if (!rows[0]) return { problem: 'missing' as const };
    const booking = toBooking(rows[0]);
    const block = rescheduleBlock(booking, rulesOf(await getSettings()));
    if (block) return { problem: block };
    if (start === booking.start) return { problem: 'same' as const };
    if (!(await isOpenSlot(connection, start, { ignoreBookingId: id }))) return { problem: 'taken' as const };
    await connection.query('UPDATE booking SET requestedStart = ? WHERE id = ?', [toDb(start), id]);
    return { booking: { ...booking, requestedStart: start } };
  });
}

export async function withdrawReschedule(id: string) {
  await db().query('UPDATE booking SET requestedStart = NULL WHERE id = ?', [id]);
}

// For Ruth's schedule page.
export async function getRescheduleRequests() {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${BOOKING_COLUMNS} FROM booking WHERE status = 'confirmed' AND requestedStart IS NOT NULL ORDER BY startsAt`,
  );
  return rows.map(toBooking);
}

// Ruth approving a request. Her yes is what moves it, so she can approve a time outside the usual
// notice rules, but never one that another booking or blocked time has taken since the client asked.
export async function approveReschedule(id: string) {
  return withLock(async (connection) => {
    const [rows] = await connection.query<RowDataPacket[]>(
      `SELECT ${BOOKING_COLUMNS} FROM booking WHERE id = ? AND status = 'confirmed' AND requestedStart IS NOT NULL`,
      [id],
    );
    if (!rows[0]) return { problem: 'missing' as const };
    const booking = toBooking(rows[0]);
    const start = booking.requestedStart!;
    if (start <= nowAtSalon()) return { problem: 'past' as const, booking };
    if (!(await isOpenSlot(connection, start, { ignoreBookingId: id, anyTime: true }))) return { problem: 'taken' as const, booking };
    const end = addMinutes(start, APPOINTMENT_MINUTES);
    await connection.query(
      `UPDATE booking SET startsAt = ?, endsAt = ?, requestedStart = NULL, rescheduleCount = rescheduleCount + 1,
         reminderSentAt = NULL WHERE id = ?`,
      [toDb(start), toDb(end), id],
    );
    return { booking: { ...booking, start, end, requestedStart: null, rescheduleCount: booking.rescheduleCount + 1 }, from: booking.start };
  });
}

export async function declineReschedule(id: string) {
  const booking = await getBooking(id);
  if (!booking || booking.status !== 'confirmed' || !booking.requestedStart) return null;
  await db().query('UPDATE booking SET requestedStart = NULL WHERE id = ?', [id]);
  return booking;
}

// Confirmed bookings starting within the next day that haven't had their reminder yet.
export async function getDueReminders() {
  const now = nowAtSalon();
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${BOOKING_COLUMNS} FROM booking
       WHERE status = 'confirmed' AND reminderSentAt IS NULL AND startsAt > ? AND startsAt <= ? ORDER BY startsAt LIMIT 50`,
    [toDb(now), toDb(addMinutes(now, 24 * 60))],
  );
  return rows.map(toBooking);
}

export async function markReminderSent(id: string) {
  await db().query('UPDATE booking SET reminderSentAt = NOW() WHERE id = ?', [id]);
}

export async function cancelBooking(id: string) {
  const booking = await getBooking(id);
  if (!booking || booking.status !== 'confirmed') return null;
  await db().query("UPDATE booking SET status = 'cancelled', requestedStart = NULL WHERE id = ?", [id]);
  return booking;
}

// Ruth can move a booking outside her usual hours, but never on top of something else.
export async function moveBooking(id: string, start: string) {
  return withLock(async (connection) => {
    const [rows] = await connection.query<RowDataPacket[]>(`SELECT ${BOOKING_COLUMNS} FROM booking WHERE id = ? AND status = 'confirmed'`, [id]);
    if (!rows[0]) return null;
    const booking = toBooking(rows[0]);
    const free = await isOpenSlot(connection, start, { ignoreBookingId: id, anyTime: true });
    if (!free) return 'taken' as const;
    const end = addMinutes(start, APPOINTMENT_MINUTES);
    await connection.query('UPDATE booking SET startsAt = ?, endsAt = ?, requestedStart = NULL, reminderSentAt = NULL WHERE id = ?', [
      toDb(start),
      toDb(end),
      id,
    ]);
    return { ...booking, start, end, requestedStart: null };
  });
}

export async function getBlockedTimes() {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT id, ${local('startsAt')} AS start, ${local('endsAt')} AS end, note FROM blocked_time WHERE endsAt >= ? ORDER BY startsAt`,
    [toDb(nowAtSalon())],
  );
  return rows as unknown as { id: string; start: string; end: string; note: string | null }[];
}

export async function addBlockedTime(start: string, end: string, note: string, id: string = randomUUID()) {
  await db().query('INSERT IGNORE INTO blocked_time (id, startsAt, endsAt, note) VALUES (?, ?, ?, ?)', [
    id,
    toDb(start),
    toDb(end),
    note || null,
  ]);
  return id;
}

export async function getBlockedTime(id: string) {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT id, ${local('startsAt')} AS start, ${local('endsAt')} AS end, note FROM blocked_time WHERE id = ?`,
    [id],
  );
  return (rows[0] as { id: string; start: string; end: string; note: string | null } | undefined) ?? null;
}

// ---- Undo for Ruth's schedule actions

// Puts back a booking Ruth cancelled, as long as nothing has taken its time since.
export async function restoreBooking(id: string) {
  return withLock(async (connection) => {
    const [rows] = await connection.query<RowDataPacket[]>(`SELECT ${BOOKING_COLUMNS} FROM booking WHERE id = ? AND status = 'cancelled'`, [id]);
    if (!rows[0]) return null;
    const booking = toBooking(rows[0]);
    if (!(await isOpenSlot(connection, booking.start, { ignoreBookingId: id, anyTime: true }))) return 'taken' as const;
    await connection.query("UPDATE booking SET status = 'confirmed' WHERE id = ?", [id]);
    return { ...booking, status: 'confirmed' as const };
  });
}

// Moves an approved request back to the old time, with the request waiting for Ruth again.
export async function unapproveReschedule(id: string, from: string, requested: string) {
  return withLock(async (connection) => {
    const [rows] = await connection.query<RowDataPacket[]>(`SELECT ${BOOKING_COLUMNS} FROM booking WHERE id = ? AND status = 'confirmed'`, [id]);
    if (!rows[0]) return null;
    const booking = toBooking(rows[0]);
    if (!(await isOpenSlot(connection, from, { ignoreBookingId: id, anyTime: true }))) return 'taken' as const;
    const end = addMinutes(from, APPOINTMENT_MINUTES);
    await connection.query(
      `UPDATE booking SET startsAt = ?, endsAt = ?, requestedStart = ?, rescheduleCount = GREATEST(rescheduleCount - 1, 0),
         reminderSentAt = NULL WHERE id = ?`,
      [toDb(from), toDb(end), toDb(requested), id],
    );
    return { ...booking, start: from, end, requestedStart: requested };
  });
}

// Puts a declined request back in Ruth's list.
export async function reopenReschedule(id: string, requested: string) {
  const [result] = await db().query<ResultSetHeader>(
    "UPDATE booking SET requestedStart = ? WHERE id = ? AND status = 'confirmed' AND requestedStart IS NULL",
    [toDb(requested), id],
  );
  return result.affectedRows === 1;
}

export async function removeBlockedTime(id: string) {
  await db().query('DELETE FROM blocked_time WHERE id = ?', [id]);
}

export async function saveWorkingHours(days: { weekday: number; isOpen: boolean; startTimes: string[] }[]) {
  await withLock(async (connection) => {
    for (const day of days) {
      await connection.query('UPDATE working_hours SET isOpen = ?, startTimes = ? WHERE weekday = ?', [
        day.isOpen ? 1 : 0,
        day.startTimes.join(','),
        day.weekday,
      ]);
    }
  });
}
