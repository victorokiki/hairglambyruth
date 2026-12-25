import type { RowDataPacket } from 'mysql2/promise';
import { salon } from '@/data/salon';
import { site } from '@/data/site';
import { db } from '@/lib/db';
import { BOOK_AHEAD_DAYS, MAX_RESCHEDULES, MIN_NOTICE_HOURS, RESCHEDULE_CUTOFF_HOURS } from '@/lib/schedule-time';

// Server only. Ruth's business details and booking rules, changed on her Settings page. Anything she
// hasn't saved, or anything the database can't give right now, falls back to the site's defaults, so
// the site still builds and shows without a database.

export type Settings = {
  phone: string;
  email: string;
  area: string;
  appointmentAddress: string;
  hoursText: string;
  instagram: string;
  tiktok: string;
  minNoticeHours: number;
  bookAheadDays: number;
  rescheduleCutoffDays: number;
  maxReschedules: number;
  // Whether a time that opens on a full day is offered to the waitlist straight away, or waits for Ruth.
  waitlistAuto: boolean;
  // Page text Ruth can change on her Website page.
  homeHeadline: string;
  homeIntro: string;
  aboutIntro: string;
  aboutStory: string;
};

export const DEFAULTS: Settings = {
  phone: salon.phone ?? '',
  email: salon.email ?? '',
  area: site.area,
  appointmentAddress: '',
  hoursText: salon.hours.text,
  instagram: site.instagram,
  tiktok: site.tiktok,
  minNoticeHours: MIN_NOTICE_HOURS,
  bookAheadDays: BOOK_AHEAD_DAYS,
  rescheduleCutoffDays: RESCHEDULE_CUTOFF_HOURS / 24,
  maxReschedules: MAX_RESCHEDULES,
  waitlistAuto: true,
  homeHeadline: salon.text.homeHeadline,
  homeIntro: salon.text.homeIntro,
  aboutIntro: salon.text.aboutIntro,
  aboutStory: salon.text.aboutStory,
};

// The choices offered on the Settings page. Only these are accepted when saving.
export const CHOICES = {
  minNoticeHours: [2, 12, 24, 48, 72],
  bookAheadDays: [30, 60, 90, 120, 180],
  rescheduleCutoffDays: [1, 2, 3, 7, 14],
  maxReschedules: [0, 1, 2, 3],
};

async function load(): Promise<Settings> {
  try {
    const [rows] = await db().query<RowDataPacket[]>('SELECT data FROM site_setting WHERE id = 1');
    return rows[0] ? { ...DEFAULTS, ...JSON.parse(rows[0].data) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

// Read on every request, so a change Ruth saves shows everywhere at once. It's one small row.
export const getSettings = async (): Promise<Settings> => ({ ...DEFAULTS, ...(await load()) });
export const getFreshSettings = getSettings;

export async function saveSettings(settings: Settings) {
  await db().query('INSERT INTO site_setting (id, data, updatedAt) VALUES (1, ?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data), updatedAt = VALUES(updatedAt)', [
    JSON.stringify(settings),
    new Date(),
  ]);
}

// "a week", "3 days", for messages to clients.
export const daysLabel = (days: number) => (days === 7 ? 'a week' : days === 14 ? 'two weeks' : days === 1 ? '1 day' : `${days} days`);

export const rulesOf = (settings: Settings) => ({ cutoffHours: settings.rescheduleCutoffDays * 24, maxMoves: settings.maxReschedules });
