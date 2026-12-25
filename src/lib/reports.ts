import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { addDays, nowAtSalon } from '@/lib/schedule-time';

// Server only. The numbers on Ruth's Reports page, for one date range: from is included, to is not.

const toDb = (date: string) => `${date} 00:00:00`;

async function moneyIn(from: string, to: string) {
  const range = [toDb(from), toDb(to)];
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') AS day, depositCents + productsCents AS cents FROM shop_order
       WHERE status = 'paid' AND createdAt >= ? AND createdAt < ?
     UNION ALL
     SELECT DATE_FORMAT(depositPaidAt, '%Y-%m-%d'), depositCents FROM booking
       WHERE source = 'manual' AND status = 'confirmed' AND depositPaidAt >= ? AND depositPaidAt < ?
     UNION ALL
     SELECT DATE_FORMAT(balancePaidAt, '%Y-%m-%d'), balancePaidCents FROM booking
       WHERE status = 'confirmed' AND balancePaidCents > 0 AND balancePaidAt >= ? AND balancePaidAt < ?
     UNION ALL
     SELECT DATE_FORMAT(paidAt, '%Y-%m-%d'), cents FROM booking_payment
       WHERE status = 'paid' AND paidAt >= ? AND paidAt < ?`,
    [...range, ...range, ...range, ...range],
  );
  return rows.map((row) => ({ day: row.day as string, cents: Number(row.cents) }));
}

async function appointments(from: string, to: string) {
  const now = nowAtSalon().replace('T', ' ');
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT b.styleLabel, b.outcome, b.status, LOWER(b.clientEmail) AS email, b.startsAt < ? AS past,
            EXISTS (SELECT 1 FROM booking e WHERE LOWER(e.clientEmail) = LOWER(b.clientEmail) AND e.status = 'confirmed' AND e.startsAt < ?) AS isReturning
       FROM booking b
       WHERE b.startsAt >= ? AND b.startsAt < ?
         AND (b.status = 'confirmed'
           -- Cancelled after being booked, not a checkout someone abandoned.
           OR (b.status = 'cancelled' AND (b.source = 'manual'
             OR EXISTS (SELECT 1 FROM shop_order o WHERE o.status = 'paid' AND JSON_CONTAINS(o.bookingIds, JSON_QUOTE(b.id))))))`,
    [now, toDb(from), toDb(from), toDb(to)],
  );
  return rows.map((row) => ({
    styleLabel: row.styleLabel as string,
    outcome: row.outcome as string | null,
    cancelled: row.status === 'cancelled',
    email: row.email as string,
    past: Boolean(row.past),
    returning: Boolean(row.isReturning),
  }));
}

export async function getReport(from: string, to: string) {
  const [money, visits] = await Promise.all([moneyIn(from, to), appointments(from, to)]);
  const held = visits.filter((visit) => !visit.cancelled);
  const happened = held.filter((visit) => visit.past);
  const noShows = happened.filter((visit) => visit.outcome === 'no-show').length;
  const clients = new Map<string, boolean>();
  for (const visit of held) clients.set(visit.email, (clients.get(visit.email) ?? false) || visit.returning);
  const returning = [...clients.values()].filter(Boolean).length;

  // Each style in a visit of several counts once.
  const styles = new Map<string, number>();
  for (const visit of held) {
    for (const label of visit.styleLabel.split(' + ')) {
      const name = label.charAt(0).toUpperCase() + label.slice(1);
      styles.set(name, (styles.get(name) ?? 0) + 1);
    }
  }

  return {
    money,
    collected: money.reduce((sum, item) => sum + item.cents, 0),
    booked: held.length,
    completed: happened.length - noShows,
    noShows,
    noShowRate: happened.length ? noShows / happened.length : 0,
    cancelled: visits.length - held.length,
    clients: clients.size,
    returning,
    newClients: clients.size - returning,
    returningRate: clients.size ? returning / clients.size : 0,
    styles: [...styles.entries()].sort((a, b) => b[1] - a[1]),
  };
}

// Money collected and appointments booked in each of the last 12 months, oldest first. Totals only.
export async function lastTwelveMonths() {
  const [year, month] = nowAtSalon().split('-').map(Number);
  const starts = Array.from({ length: 13 }, (_, i) => new Date(Date.UTC(year, month - 12 + i, 1)).toISOString().slice(0, 10));
  const [from, to] = [starts[0], starts[12]];
  const [money, [visits]] = await Promise.all([
    moneyIn(from, to),
    db().query<RowDataPacket[]>(
      "SELECT DATE_FORMAT(startsAt, '%Y-%m') AS month, COUNT(*) AS n FROM booking WHERE status = 'confirmed' AND startsAt >= ? AND startsAt < ? GROUP BY month",
      [`${from} 00:00:00`, `${to} 00:00:00`],
    ),
  ]);
  return starts.slice(0, 12).map((start) => {
    const key = start.slice(0, 7);
    return {
      month: key,
      collectedCents: money.filter((item) => item.day.startsWith(key)).reduce((sum, item) => sum + item.cents, 0),
      appointments: Number(visits.find((row) => row.month === key)?.n ?? 0),
    };
  });
}

export type Range = { key: string; label: string; from: string; to: string; previous: { from: string; to: string }; bucket: 'week' | 'month' };

const monthStart = (date: string) => `${date.slice(0, 7)}-01`;
const shiftMonths = (date: string, by: number) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCMonth(value.getUTCMonth() + by);
  return value.toISOString().slice(0, 10);
};

export function rangeFor(key: string | undefined): Range {
  const today = nowAtSalon().slice(0, 10);
  const thisMonth = monthStart(today);
  if (key === 'last-month') {
    const from = shiftMonths(thisMonth, -1);
    return { key, label: 'Last month', from, to: thisMonth, previous: { from: shiftMonths(from, -1), to: from }, bucket: 'week' };
  }
  if (key === 'year') {
    const from = `${today.slice(0, 4)}-01-01`;
    const to = `${Number(today.slice(0, 4)) + 1}-01-01`;
    return { key, label: 'This year', from, to, previous: { from: shiftMonths(from, -12), to: from }, bucket: 'month' };
  }
  const to = shiftMonths(thisMonth, 1);
  return { key: 'month', label: 'This month', from: thisMonth, to, previous: { from: shiftMonths(thisMonth, -1), to: thisMonth }, bucket: 'week' };
}

// Money in, split into weeks (starting each Monday inside the range) or months.
export function bucketMoney(money: { day: string; cents: number }[], range: Range) {
  const buckets: { from: string; label: string; cents: number }[] = [];
  const short = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-CA', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
  if (range.bucket === 'month') {
    for (let from = range.from; from < range.to; from = shiftMonths(from, 1)) buckets.push({ from, label: short(from, { month: 'short' }), cents: 0 });
  } else {
    for (let from = range.from; from < range.to; from = addDays(from, 7)) buckets.push({ from, label: short(from, { month: 'short', day: 'numeric' }), cents: 0 });
  }
  for (const item of money) {
    const bucket = [...buckets].reverse().find((entry) => entry.from <= item.day);
    if (bucket) bucket.cents += item.cents;
  }
  return buckets;
}
