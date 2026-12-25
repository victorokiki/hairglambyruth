import { createHash, timingSafeEqual } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import packageJson from '../../../../package.json';
import { site } from '@/data/site';
import { db } from '@/lib/db';
import { FEATURES, type Feature } from '@/lib/features';
import { changePlatform, type Platform, type PlatformChange, readPlatform } from '@/lib/platform';
import { getReport, rangeFor, lastTwelveMonths } from '@/lib/reports';
import { nowAtSalon } from '@/lib/schedule-time';

export const dynamic = 'force-dynamic';

// The private connection to the super admin. Every request needs this salon's own PLATFORM_KEY in the
// Authorization header. GET gives totals and settings, never a client's name, email, phone or booking.
// PATCH pauses the site or turns features on and off.

const KEY_LENGTH = 32;
const NOTE_LENGTH = 500;
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const digest = (text: string) => createHash('sha256').update(text).digest();

// Returns the refusal, or null when the key is right. A missing or short key keeps the connection shut.
function refuse(request: Request) {
  const key = process.env.PLATFORM_KEY ?? '';
  if (key.length < KEY_LENGTH) return reply({ error: 'Not found' }, 404);
  const given = request.headers.get('authorization') ?? '';
  return timingSafeEqual(digest(given), digest(`Bearer ${key}`)) ? null : reply({ error: 'Not allowed' }, 401);
}

const settingsOf = (platform: Platform) => ({
  status: platform.status,
  note: platform.note,
  features: Object.fromEntries(FEATURES.map((feature) => [feature, !platform.off.includes(feature)])),
  updatedAt: platform.updatedAt,
});

// Picked out one by one, so nothing added to Reports later can leave the site by accident.
async function totals(from: string, to: string) {
  const report = await getReport(from, to);
  return {
    collectedCents: report.collected,
    appointments: report.booked,
    completed: report.completed,
    noShows: report.noShows,
    cancelled: report.cancelled,
    clients: report.clients,
    newClients: report.newClients,
  };
}

async function upcoming() {
  const [rows] = await db().query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM booking WHERE status = 'confirmed' AND startsAt >= ?", [
    nowAtSalon().replace('T', ' '),
  ]);
  return Number(rows[0].n);
}

export async function GET(request: Request) {
  const refused = refuse(request);
  if (refused) return refused;
  try {
    const month = rangeFor('month');
    const [platform, thisMonth, lastMonth, allTime, coming, months] = await Promise.all([
      readPlatform(),
      totals(month.from, month.to),
      totals(month.previous.from, month.previous.to),
      totals('2000-01-01', '2100-01-01'),
      upcoming(),
      lastTwelveMonths(),
    ]);
    return reply({
      salon: { name: site.name, owner: site.owner, city: site.city, url: site.url },
      version: packageJson.version,
      ...settingsOf(platform),
      totals: { currency: 'CAD', upcomingAppointments: coming, thisMonth, lastMonth, allTime },
      history: months,
      // Whether each part is set up, never the settings themselves.
      setup: {
        livePayments: /^(sk|rk)_live_/.test(process.env.STRIPE_API_KEY ?? ''),
        email: Boolean(process.env.SMTP_HOST),
        reminders: Boolean(process.env.CRON_SECRET),
      },
    });
  } catch {
    console.error('Could not answer the super admin. Has db/platform.sql been imported?');
    return reply({ error: 'Unavailable' }, 503);
  }
}

// Anything it doesn't recognise is refused, so a typing mistake never half-applies.
function parseChange(body: unknown): PlatformChange | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const { status, note, features, ...unknown } = body as Record<string, unknown>;
  if (Object.keys(unknown).length || (status === undefined && note === undefined && features === undefined)) return null;
  if (status !== undefined && status !== 'active' && status !== 'suspended') return null;
  if (note !== undefined && (typeof note !== 'string' || note.length > NOTE_LENGTH)) return null;
  if (features !== undefined) {
    if (!features || typeof features !== 'object' || Array.isArray(features)) return null;
    const ok = Object.entries(features).every(([name, on]) => FEATURES.includes(name as Feature) && typeof on === 'boolean');
    if (!ok) return null;
  }
  return { status, note: note?.trim(), features } as PlatformChange;
}

export async function PATCH(request: Request) {
  const refused = refuse(request);
  if (refused) return refused;
  const change = parseChange(await request.json().catch(() => null));
  if (!change) return reply({ error: 'Not a valid change' }, 400);
  try {
    const { before, after } = await changePlatform(change);
    return reply({ ...settingsOf(after), previous: settingsOf(before) });
  } catch {
    console.error('Could not save a change from the super admin. Has db/platform.sql been imported?');
    return reply({ error: 'Unavailable' }, 503);
  }
}
