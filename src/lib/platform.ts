import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { FEATURES, type Feature } from '@/lib/features';

// Server only. What the super admin has set for this salon. The super admin sends changes to
// /api/platform/ and they're kept in this site's own database, so the site never has to reach the super
// admin to work. If the database can't answer, the last known settings are used.

export type Platform = { status: 'active' | 'suspended'; note: string; off: Feature[]; updatedAt: Date | null };
export type PlatformChange = { status?: Platform['status']; note?: string; features?: Partial<Record<Feature, boolean>> };

const OPEN: Platform = { status: 'active', note: '', off: [], updatedAt: null };
const KEEP_MS = 5000;
const WAIT_MS = 2000;

function toPlatform(row: RowDataPacket | undefined): Platform {
  if (!row) return OPEN;
  let off: unknown = [];
  try {
    off = JSON.parse(row.featuresOff);
  } catch {
    // An unreadable list leaves every feature on.
  }
  return {
    status: row.status === 'suspended' ? 'suspended' : 'active',
    note: row.note,
    off: FEATURES.filter((feature) => Array.isArray(off) && off.includes(feature)),
    updatedAt: row.updatedAt,
  };
}

const SELECT = 'SELECT status, note, featuresOff, updatedAt FROM platform_state WHERE id = 1';

// Always from the database, and fails if it can't answer. For the super admin, who must see the truth.
export async function readPlatform() {
  const [rows] = await db().query<RowDataPacket[]>(SELECT);
  return toPlatform(rows[0]);
}

let known = OPEN;
let checkedAt = 0;
let checking: Promise<Platform> | null = null;

async function check() {
  let timer: NodeJS.Timeout | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('The database took too long.')), WAIT_MS);
    });
    known = await Promise.race([readPlatform(), late]);
  } catch {
    // Not imported yet, or the database is down: carry on with what was known.
  } finally {
    clearTimeout(timer);
    checkedAt = Date.now();
    checking = null;
  }
  return known;
}

// Checked at most every few seconds, because every page asks.
export async function getPlatform(): Promise<Platform> {
  if (Date.now() - checkedAt < KEEP_MS) return known;
  checking ??= check();
  return checking;
}

export const hasFeature = async (feature: Feature) => !(await getPlatform()).off.includes(feature);
export const isSuspended = async () => (await getPlatform()).status === 'suspended';

// Changes only what's given. Returns the settings from before too, so the super admin can undo.
export async function changePlatform(change: PlatformChange) {
  const connection = await db().getConnection();
  try {
    await connection.beginTransaction();
    await connection.query('INSERT IGNORE INTO platform_state (id) VALUES (1)');
    const [rows] = await connection.query<RowDataPacket[]>(`${SELECT} FOR UPDATE`);
    const before = toPlatform(rows[0]);
    const after: Platform = {
      status: change.status ?? before.status,
      note: change.note ?? before.note,
      off: FEATURES.filter((feature) => !(change.features?.[feature] ?? !before.off.includes(feature))),
      updatedAt: new Date(),
    };
    await connection.query('UPDATE platform_state SET status = ?, note = ?, featuresOff = ?, updatedAt = ? WHERE id = 1', [
      after.status,
      after.note,
      JSON.stringify(after.off),
      after.updatedAt,
    ]);
    await connection.commit();
    known = after;
    checkedAt = Date.now();
    return { before, after };
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    connection.release();
  }
}
