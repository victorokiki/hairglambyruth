import { hasFeature, isSuspended } from '@/lib/platform';
import { randomBytes, randomUUID } from 'node:crypto';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { getDays, isOpenSlot, toDb, withLock } from '@/lib/schedule';
import { nowAtSalon } from '@/lib/schedule-time';
import { getSettings } from '@/lib/settings';

// Server only. Clients waiting for a time on a full day. When a time opens on that day, the first person
// waiting whose part of the day fits is offered it: the time is held for them for OFFER_HOURS and they get
// an email with a link that puts it in their cart. If they don't book in time, the next person gets it.

export const OFFER_HOURS = 2;

export const PARTS = {
  any: 'Any time',
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
} as const;
export type Part = keyof typeof PARTS;
export const isPart = (value: unknown): value is Part => typeof value === 'string' && value in PARTS;

// Morning is before noon, afternoon until 5 PM, evening after.
export const fitsPart = (start: string, part: Part) => {
  const time = start.slice(11, 16);
  if (part === 'morning') return time < '12:00';
  if (part === 'afternoon') return time >= '12:00' && time < '17:00';
  if (part === 'evening') return time >= '17:00';
  return true;
};

export type WaitlistCart = { styles: string[]; addOns: string[] };

export type WaitlistEntry = {
  id: string;
  day: string;
  part: Part;
  styleLabel: string;
  cart: WaitlistCart;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  userId: string | null;
  status: 'waiting' | 'offered' | 'booked' | 'removed';
  offeredStart: string | null;
  offerExpiresAt: Date | null;
  offerToken: string | null;
  skippedStart: string | null;
  createdAt: Date;
};

const COLUMNS = `id, DATE_FORMAT(day, '%Y-%m-%d') AS day, part, styleLabel, cart, clientName, clientEmail, clientPhone, userId, status,
  DATE_FORMAT(offeredStart, '%Y-%m-%dT%H:%i') AS offeredStart, offerExpiresAt, offerToken,
  DATE_FORMAT(skippedStart, '%Y-%m-%dT%H:%i') AS skippedStart, createdAt`;

const toEntry = (row: RowDataPacket) => {
  let cart: WaitlistCart = { styles: [], addOns: [] };
  try {
    cart = JSON.parse(row.cart);
  } catch {
    // An unreadable cart just means claiming starts from an empty one.
  }
  return { ...row, cart, part: isPart(row.part) ? row.part : 'any' } as unknown as WaitlistEntry;
};

const today = () => nowAtSalon().slice(0, 10);

// ---- Joining and leaving

export type JoinRequest = {
  day: string;
  part: Part;
  styleLabel: string;
  cart: WaitlistCart;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  userId: string | null;
};

// Only a day that's really full can be joined; if it has an open time, the client should just book it.
// Joining the same day again updates the entry instead of adding a second one.
export async function joinWaitlist(request: JoinRequest): Promise<{ problem: 'open' | 'closed' } | { id: string; again: boolean }> {
  const { days, full } = await getDays();
  if (days.some((day) => day.date === request.day)) return { problem: 'open' };
  if (!full.includes(request.day)) return { problem: 'closed' };
  const email = request.clientEmail.toLowerCase();
  const [existing] = await db().query<RowDataPacket[]>(
    "SELECT id FROM waitlist WHERE day = ? AND LOWER(clientEmail) = ? AND status IN ('waiting', 'offered')",
    [request.day, email],
  );
  const id = (existing[0]?.id as string | undefined) ?? randomUUID();
  if (existing[0]) {
    await db().query('UPDATE waitlist SET part = ?, styleLabel = ?, cart = ?, clientName = ?, clientPhone = ? WHERE id = ?', [
      request.part,
      request.styleLabel,
      JSON.stringify(request.cart),
      request.clientName,
      request.clientPhone,
      id,
    ]);
  } else {
    await db().query(
      `INSERT INTO waitlist (id, day, part, styleLabel, cart, clientName, clientEmail, clientPhone, userId, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        request.day,
        request.part,
        request.styleLabel,
        JSON.stringify(request.cart),
        request.clientName,
        email,
        request.clientPhone,
        request.userId,
        new Date(),
      ],
    );
  }
  return { id, again: Boolean(existing[0]) };
}

export async function getEntry(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [rows] = await db().query<RowDataPacket[]>(`SELECT ${COLUMNS} FROM waitlist WHERE id = ?`, [id]);
  return rows[0] ? toEntry(rows[0]) : null;
}

// Leaving also lets go of any time being held, which goes to the next person.
export async function removeEntry(id: string) {
  const entry = await getEntry(id);
  if (!entry || (entry.status !== 'waiting' && entry.status !== 'offered')) return null;
  await db().query(
    "UPDATE waitlist SET status = 'removed', removedAt = ?, offeredStart = NULL, offerExpiresAt = NULL, offerToken = NULL WHERE id = ?",
    [new Date(), id],
  );
  return entry;
}

// Undo puts them back in their place in the queue, waiting again.
export async function restoreEntry(id: string) {
  const [result] = await db().query<import('mysql2/promise').ResultSetHeader>(
    "UPDATE waitlist SET status = 'waiting', removedAt = NULL WHERE id = ? AND status = 'removed' AND day >= ?",
    [id, today()],
  );
  return result.affectedRows === 1;
}

export async function clientWaitlist(userId: string, email: string) {
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${COLUMNS} FROM waitlist WHERE (userId = ? OR LOWER(clientEmail) = ?) AND status IN ('waiting', 'offered') AND day >= ?
       ORDER BY day`,
    [userId, email.toLowerCase(), today()],
  );
  return rows.map(toEntry);
}

// ---- Offers

// An offer someone is claiming, if it's still open.
export async function getOffer(token: unknown) {
  if (typeof token !== 'string' || !/^[\w-]{20,64}$/.test(token)) return null;
  const [rows] = await db().query<RowDataPacket[]>(`SELECT ${COLUMNS} FROM waitlist WHERE offerToken = ? AND status = 'offered' AND offerExpiresAt > ?`, [
    token,
    new Date(),
  ]);
  return rows[0] ? toEntry(rows[0]) : null;
}

// Written on the locked connection, so it can't wait on rows that same transaction already changed.
async function setOffer(connection: PoolConnection, id: string, start: string) {
  const token = randomBytes(24).toString('base64url');
  const expires = new Date(Date.now() + OFFER_HOURS * 3_600_000);
  await connection.query(
    "UPDATE waitlist SET status = 'offered', offeredStart = ?, offerExpiresAt = ?, offerToken = ? WHERE id = ? AND status = 'waiting'",
    [toDb(start), expires, token, id],
  );
}

// The open times on each waited-for day, with times already offered to someone counted as taken.
async function openTimes(connection?: PoolConnection) {
  const { days } = await getDays(undefined, { connection });
  return new Map(days.map((day) => [day.date, day.slots]));
}

// Ruth offering a time herself, from her Waitlist page.
export async function offerTime(id: string, start: string) {
  const result = await withLock(async (connection) => {
    const entry = await getEntry(id);
    if (!entry || entry.status !== 'waiting') return null;
    const slots = (await openTimes(connection)).get(entry.day) ?? [];
    if (!slots.includes(start) || start.slice(0, 10) !== entry.day) return 'taken' as const;
    await setOffer(connection, id, start);
    return entry;
  });
  if (result && result !== 'taken') await emailOffer(id);
  return result;
}

// Takes an offer back without sending anything. That time isn't offered to them again automatically.
export async function withdrawOffer(id: string) {
  await db().query(
    `UPDATE waitlist SET status = 'waiting', skippedStart = offeredStart, offeredStart = NULL, offerExpiresAt = NULL, offerToken = NULL
       WHERE id = ? AND status = 'offered'`,
    [id],
  );
}

async function emailOffer(id: string) {
  const entry = await getEntry(id);
  if (!entry || entry.status !== 'offered' || !entry.offerToken || !entry.offeredStart) return;
  try {
    const { sendWaitlistOfferEmail } = await import('@/lib/booking-email');
    await sendWaitlistOfferEmail(entry);
  } catch (error) {
    console.error(`Could not email the waitlist offer ${entry.id}.`, error);
  }
}

// Brings the waitlist up to date. Called after anything that changes the calendar, and every hour by
// the reminders job, which also hands on offers that ran out. Safe to call as often as needed.
export async function runWaitlist() {
  // While the feature is off or the site is paused, nobody new is offered a time. Everyone keeps their place.
  const auto = (await getSettings()).waitlistAuto && (await hasFeature('waitlist')) && !(await isSuspended());
  const offered = await withLock(async (connection) => {
    const now = new Date();
    // Offers that ran out: back to waiting, and that time isn't offered to them again.
    await connection.query(
      `UPDATE waitlist SET status = 'waiting', skippedStart = offeredStart, offeredStart = NULL, offerExpiresAt = NULL, offerToken = NULL
         WHERE status = 'offered' AND offerExpiresAt <= ?`,
      [now],
    );
    // Anyone who has since booked that day is done waiting.
    await connection.query(
      `UPDATE waitlist w SET status = 'booked', offeredStart = NULL, offerExpiresAt = NULL, offerToken = NULL
         WHERE w.status IN ('waiting', 'offered') AND EXISTS (
           SELECT 1 FROM booking b WHERE b.status = 'confirmed' AND LOWER(b.clientEmail) = LOWER(w.clientEmail) AND DATE(b.startsAt) = w.day)`,
    );
    // Offers for times someone else has since taken are withdrawn.
    const [held] = await connection.query<RowDataPacket[]>(`SELECT ${COLUMNS} FROM waitlist WHERE status = 'offered'`);
    for (const entry of held.map(toEntry)) {
      if (!(await isOpenSlot(connection, entry.offeredStart!, { ignoreEmail: entry.clientEmail, anyTime: false }))) {
        await connection.query(
          "UPDATE waitlist SET status = 'waiting', offeredStart = NULL, offerExpiresAt = NULL, offerToken = NULL WHERE id = ?",
          [entry.id],
        );
      }
    }
    if (!auto) return [];

    // First come, first offered: each waiting person gets the earliest open time in their part of the day.
    const [waiting] = await connection.query<RowDataPacket[]>(
      `SELECT ${COLUMNS} FROM waitlist WHERE status = 'waiting' AND day >= ? ORDER BY day, createdAt`,
      [today()],
    );
    if (waiting.length === 0) return [];
    const open = await openTimes(connection);
    const ids: string[] = [];
    for (const entry of waiting.map(toEntry)) {
      const slots = open.get(entry.day) ?? [];
      const start = slots.find((slot) => fitsPart(slot, entry.part) && slot !== entry.skippedStart);
      if (!start) continue;
      await setOffer(connection, entry.id, start);
      open.set(
        entry.day,
        slots.filter((slot) => slot !== start),
      );
      ids.push(entry.id);
    }
    return ids;
  });
  for (const id of offered) await emailOffer(id);
  return offered.length;
}

// ---- Ruth's Waitlist page

export type AdminEntry = WaitlistEntry & { openTimes: string[] };

export async function adminWaitlist(): Promise<AdminEntry[]> {
  if (!(await hasFeature('waitlist'))) return [];
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${COLUMNS} FROM waitlist WHERE status IN ('waiting', 'offered') AND day >= ? ORDER BY day, createdAt`,
    [today()],
  );
  const open = rows.length ? await openTimes() : new Map<string, string[]>();
  return rows.map((row) => {
    const entry = toEntry(row);
    const slots = open.get(entry.day) ?? [];
    // Times in their part of the day first, so the first button is the best fit.
    return { ...entry, openTimes: [...slots.filter((s) => fitsPart(s, entry.part)), ...slots.filter((s) => !fitsPart(s, entry.part))] };
  });
}

export async function waitlistCount() {
  if (!(await hasFeature('waitlist'))) return 0;
  try {
    const [rows] = await db().query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM waitlist WHERE status IN ('waiting', 'offered') AND day >= ?", [
      today(),
    ]);
    return Number(rows[0]?.n ?? 0);
  } catch {
    return 0;
  }
}

// The numbers at the top of Ruth's Waitlist page.
export async function waitlistStats() {
  try {
    const [rows] = await db().query<RowDataPacket[]>(
      `SELECT
         SUM(status = 'waiting' AND day >= ?) AS waiting,
         SUM(status = 'offered' AND day >= ?) AS offered,
         COUNT(DISTINCT CASE WHEN status IN ('waiting', 'offered') AND day >= ? THEN day END) AS days,
         SUM(status = 'booked' AND createdAt >= ?) AS booked
       FROM waitlist`,
      [today(), today(), today(), new Date(Date.now() - 30 * 86_400_000)],
    );
    const row = rows[0] ?? {};
    return { waiting: Number(row.waiting ?? 0), offered: Number(row.offered ?? 0), days: Number(row.days ?? 0), booked: Number(row.booked ?? 0) };
  } catch {
    return { waiting: 0, offered: 0, days: 0, booked: 0 };
  }
}
