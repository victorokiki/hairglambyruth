import { site } from '@/data/site';

// Working with appointment times, which are the salon's own wall-clock strings like 2026-11-21T15:00.
// They sort correctly as text. Nothing here touches the database, so the browser can use it too.

export const TIME_ZONE = site.timeZone;
export const MIN_NOTICE_HOURS = 24;
export const BOOK_AHEAD_DAYS = 60;
// Each start time takes one client, however long the style takes. This length only gives a booking
// an end in the database, so Ruth can move one to a custom time without overlapping another.
export const APPOINTMENT_MINUTES = 60;
// Clients can move their own booking up to this long before it starts, this many times. After that they contact Ruth.
// Change the label with the hours, since clients see the label.
export const RESCHEDULE_CUTOFF_HOURS = 7 * 24;
export const RESCHEDULE_CUTOFF_LABEL = 'a week';
export const MAX_RESCHEDULES = 1;

export const timesLabel = (count: number) => (count === 1 ? 'once' : count === 2 ? 'twice' : `${count} times`);

export type DayHours = { isOpen: boolean; startTimes: string[] };
export type Busy = { start: string; end: string };

const pad = (value: number) => String(value).padStart(2, '0');

const fromUtc = (date: Date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;

export function addMinutes(local: string, minutes: number) {
  return fromUtc(new Date(Date.parse(`${local}:00Z`) + minutes * 60_000));
}

export const addDays = (date: string, days: number) => addMinutes(`${date}T00:00`, days * 1440).slice(0, 10);

export const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

export function nowAtSalon(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

export const isLocalTime = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}:00Z`));

export const isTaken = (start: string, busy: Busy[]) => busy.some((taken) => taken.start <= start && taken.end > start);

// The start times still open on one day.
export function slotsForDay({
  date,
  hours,
  busy,
  earliest,
}: {
  date: string;
  hours: DayHours | undefined;
  busy: Busy[];
  earliest: string;
}) {
  if (!hours?.isOpen) return [];
  return hours.startTimes
    .map((time) => `${date}T${time}`)
    .filter((start) => start >= earliest && !isTaken(start, busy));
}

const asDate = (local: string) => new Date(`${local}:00Z`);

export const formatDay = (local: string) =>
  new Intl.DateTimeFormat('en-CA', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(asDate(local));

export const formatTime = (local: string) =>
  new Intl.DateTimeFormat('en-CA', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' })
    .format(asDate(local))
    .replace(/\s?a\.m\./i, ' AM')
    .replace(/\s?p\.m\./i, ' PM');

export const formatWhen = (local: string) => `${formatDay(local)} at ${formatTime(local)}`;

// Why a client can't move this booking themselves, or null if they can.
export function rescheduleBlock(
  booking: { start: string; status: string; rescheduleCount: number },
  rules = { cutoffHours: RESCHEDULE_CUTOFF_HOURS, maxMoves: MAX_RESCHEDULES },
  now = nowAtSalon(),
) {
  if (booking.status !== 'confirmed') return 'cancelled' as const;
  if (booking.start <= now) return 'past' as const;
  if (booking.start < addMinutes(now, rules.cutoffHours * 60)) return 'too-late' as const;
  if (booking.rescheduleCount >= rules.maxMoves) return 'used-up' as const;
  return null;
}
