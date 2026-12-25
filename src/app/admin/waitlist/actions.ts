'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { scheduleChanged } from '@/lib/schedule';
import { isLocalTime } from '@/lib/schedule-time';
import { getSettings, saveSettings } from '@/lib/settings';
import { requireAdmin, requireTeam, requireFeature } from '@/lib/session';
import { recordUndo, takeUndo } from '@/lib/undo';
import { getEntry, offerTime, removeEntry, restoreEntry, withdrawOffer } from '@/lib/waitlist';

const PAGE = '/admin/waitlist/';

function done(message: string, undo?: string): never {
  revalidatePath('/admin', 'layout');
  redirect(`${PAGE}?${new URLSearchParams({ message, ...(undo ? { undo } : {}) })}`);
}

export async function offerWaitlistTime(id: string, start: string) {
  await requireTeam();
  await requireFeature('waitlist');
  if (!isLocalTime(start)) done('taken');
  const result = await offerTime(id, start);
  if (!result) done('missing');
  if (result === 'taken') done('taken');
  done('offered', await recordUndo('waitlist-offered', 'admin', { id }));
}

export async function withdrawWaitlistOffer(id: string) {
  await requireTeam();
  await requireFeature('waitlist');
  const entry = await getEntry(id);
  if (!entry || entry.status !== 'offered' || !entry.offeredStart) done('missing');
  await withdrawOffer(id);
  done('withdrawn', await recordUndo('waitlist-withdrawn', 'admin', { id, start: entry.offeredStart }));
}

export async function removeFromWaitlist(id: string) {
  await requireTeam();
  await requireFeature('waitlist');
  const entry = await removeEntry(id);
  if (!entry) done('missing');
  // A time that was held for them goes to the next person.
  if (entry.status === 'offered') await scheduleChanged();
  done('removed', await recordUndo('waitlist-removed', 'admin', { id }));
}

export async function setWaitlistAuto(on: boolean) {
  await requireAdmin();
  await requireFeature('waitlist');
  const before = await getSettings();
  await saveSettings({ ...before, waitlistAuto: on });
  if (on) await scheduleChanged();
  done(on ? 'auto-on' : 'auto-off', await recordUndo('waitlist-auto', 'admin', { on: before.waitlistAuto }));
}

type WaitlistUndo = { id?: string; start?: string; on?: boolean };

export async function undoWaitlistAction(undoId: string) {
  const user = await requireTeam();
  await requireFeature('waitlist');
  const undo = await takeUndo<WaitlistUndo>(undoId, 'admin');
  if (!undo) done('undo-expired');
  const { id, start, on } = undo.payload;
  switch (undo.kind) {
    case 'waitlist-offered':
      await withdrawOffer(id!);
      break;
    case 'waitlist-withdrawn': {
      const result = await offerTime(id!, start!);
      if (result === 'taken' || !result) done('undo-taken');
      break;
    }
    case 'waitlist-removed':
      if (!(await restoreEntry(id!))) done('undo-expired');
      break;
    case 'waitlist-auto':
      if (user.role !== 'admin') done('undo-expired');
      await saveSettings({ ...(await getSettings()), waitlistAuto: Boolean(on) });
      break;
    default:
      done('undo-expired');
  }
  done('undone');
}
