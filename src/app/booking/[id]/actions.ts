'use server';

import { site } from '@/data/site';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { openBooking } from '@/app/booking/[id]/access';
import { sendRescheduleRequestEmails, sendStyleChangedEmails } from '@/lib/booking-email';
import { loadPrices } from '@/lib/prices';
import { getBooking, requestReschedule, withdrawReschedule } from '@/lib/schedule';
import { priceChange, saveStyle, snapshotOf, styleBlock, type StyleSnapshot } from '@/lib/style-change';
import { isLocalTime } from '@/lib/schedule-time';
import { recordUndo, takeUndo } from '@/lib/undo';

export type RescheduleState = { error?: string };

const problems: Record<string, string> = {
  missing: 'We couldn’t find this booking.',
  cancelled: 'This booking was cancelled, so it can’t be moved.',
  past: 'This appointment has already happened.',
  'too-late': `It’s too close to your appointment to ask here. Please contact ${site.owner}.`,
  'used-up': `This booking has already been moved once. Please contact ${site.owner}.`,
  same: 'That’s the time you already have. Choose a different one.',
  taken: 'That time isn’t available any more. Please choose another one.',
};

const back = (id: string, key: string, result: string, undo?: string): never =>
  redirect(`/booking/${id}/?${new URLSearchParams({ ...(key ? { key } : {}), result, ...(undo ? { undo } : {}) })}`);

// Undo for a client's own actions belongs to their booking, so nobody else can use it.
const owner = (id: string) => `booking:${id}`;

export async function askToReschedule(id: string, key: string, _previous: RescheduleState, form: FormData): Promise<RescheduleState> {
  const start = String(form.get('start') ?? '');
  if (!isLocalTime(start)) return { error: 'Choose a new time first.' };
  if (!(await openBooking(id, key))) return { error: problems.missing };

  const result = await requestReschedule(id, start);
  if (!result.booking) return { error: problems[result.problem ?? 'missing'] };

  let emailed = true;
  try {
    await sendRescheduleRequestEmails(result.booking);
  } catch {
    console.error(`Could not email the reschedule request for booking ${id}.`);
    emailed = false;
  }
  revalidatePath('/account/');
  revalidatePath('/admin/schedule/');
  return back(id, key, emailed ? 'requested' : 'requested-no-email', await recordUndo('request-sent', owner(id), {}));
}

export async function withdrawRequest(id: string, key: string) {
  const booking = await openBooking(id, key);
  if (!booking) return back(id, key, 'missing');
  await withdrawReschedule(id);
  revalidatePath('/account/');
  revalidatePath('/admin/schedule/');
  back(id, key, 'withdrawn', booking.requestedStart ? await recordUndo('request-withdrawn', owner(id), { requested: booking.requestedStart }) : undefined);
}

export type StyleState = { error?: string };

// The client picks new styles and extras; the price comes from Ruth's list, never the browser.
export async function changeStyle(id: string, key: string, _previous: StyleState, form: FormData): Promise<StyleState> {
  const booking = await openBooking(id, key);
  if (!booking) return { error: problems.missing };
  if (styleBlock(booking)) return { error: 'This appointment has already happened, so its style can’t be changed.' };
  await loadPrices(true);
  const styles = form.getAll('style').map(String).filter(Boolean);
  const extras = form.getAll('extra').map(String);
  const next = await priceChange(booking, styles, extras);
  if (!next) return { error: 'Choose at least one style from the list.' };
  if (next.styleLabel === booking.styleLabel && next.addOns.join() === booking.addOns.join()) {
    return { error: 'That’s the style you already have. Pick something different, or go back.' };
  }
  const before = snapshotOf(booking);
  if (!(await saveStyle(id, next, new Date()))) return { error: 'This appointment has already happened, so its style can’t be changed.' };

  const changed = await getBooking(id);
  try {
    if (changed) await sendStyleChangedEmails(changed, before);
  } catch {
    console.error(`Could not email the style change for booking ${id}.`);
  }
  revalidatePath('/account/');
  revalidatePath('/admin/schedule/');
  return back(id, key, 'style-changed', await recordUndo('style-changed', owner(id), before));
}

export async function undoClientAction(id: string, key: string, undoId: string) {
  if (!(await openBooking(id, key))) return back(id, key, 'missing');
  const undo = await takeUndo<{ requested?: string } & Partial<StyleSnapshot>>(undoId, owner(id));
  if (!undo) return back(id, key, 'undo-expired');
  if (undo.kind === 'style-changed') {
    const { requested: _, ...before } = undo.payload;
    if (!(await saveStyle(id, before as StyleSnapshot, null))) back(id, key, 'style-locked');
  }
  if (undo.kind === 'request-sent') await withdrawReschedule(id);
  if (undo.kind === 'request-withdrawn') {
    // Asked again with the same time, under the same rules. Ruth already has the first email about it.
    const result = await requestReschedule(id, undo.payload.requested!);
    if (!result.booking) back(id, key, 'undo-taken');
  }
  revalidatePath('/account/');
  revalidatePath('/admin/schedule/');
  back(id, key, 'undone');
}
