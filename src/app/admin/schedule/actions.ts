'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { findAnyBookable as findBookable, priceVisit } from '@/data/services';
import { balanceLeft, createManualBooking, deleteManualBooking, PAYMENT_METHODS, recordBalance, setOutcome } from '@/lib/admin';
import {
  sendCancelledEmail,
  sendManualBookingEmail,
  sendMovedEmail,
  sendRescheduleApprovedEmail,
  sendRescheduleDeclinedEmail,
  sendRestoredEmail,
} from '@/lib/booking-email';
import {
  addBlockedTime,
  approveReschedule,
  cancelBooking,
  declineReschedule,
  getBlockedTime,
  getBooking,
  getWorkingHours,
  moveBooking,
  removeBlockedTime,
  reopenReschedule,
  restoreBooking,
  saveWorkingHours,
  scheduleChanged,
  unapproveReschedule,
} from '@/lib/schedule';
import { isLocalTime, nowAtSalon } from '@/lib/schedule-time';
import { loadPrices } from '@/lib/prices';
import { requireAdmin, requireTeam } from '@/lib/session';
import { recordUndo, takeUndo } from '@/lib/undo';

const PAGE = '/admin/schedule/';
const AVAILABILITY = '/admin/schedule/availability/';
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
// Only pages in the admin area, so a crafted form can't send Ruth anywhere else.
// The calendar's own view (?view=week&date=...&sel=...) may come along, with simple values only.
const safe = (back: unknown) =>
  typeof back === 'string' && /^\/admin\/[\w/-]*(\?[\w=&%.-]*)?$/.test(back) ? back : PAGE;

function done(message: string, undo?: string, back: string = PAGE): never {
  // Anything here may have freed or taken a time, so the waitlist catches up in the background.
  void scheduleChanged();
  revalidatePath('/admin', 'layout');
  const to = safe(back);
  redirect(`${to}${to.includes('?') ? '&' : '?'}${new URLSearchParams({ message, ...(undo ? { undo } : {}) })}`);
}

type Hours = { weekday: number; isOpen: boolean; startTimes: string[] }[];
type ScheduleUndo = {
  id?: string;
  hours?: Hours;
  block?: { id: string; start: string; end: string; note: string | null };
  from?: string;
  requested?: string;
  outcome?: 'completed' | 'no-show' | null;
  cents?: number;
  method?: string | null;
  by?: string | null;
};

// An email failing doesn't stop the change, so it's tried quietly and reported in the message.
async function tryEmail(send: () => Promise<void>, what: string) {
  try {
    await send();
    return true;
  } catch {
    console.error(`Could not send the ${what} email.`);
    return false;
  }
}

// ---- Availability

export async function saveHours(form: FormData) {
  await requireAdmin();
  const days = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    isOpen: form.get(`open-${weekday}`) === 'on',
    // Blanks are fine. The times are sorted and repeats removed.
    startTimes: [...new Set(form.getAll(`start-${weekday}`).map(String).filter(Boolean))].sort(),
  }));
  if (days.some((day) => day.startTimes.some((time) => !CLOCK.test(time)) || (day.isOpen && day.startTimes.length === 0))) {
    done('hours-invalid', undefined, AVAILABILITY);
  }
  const before = [...(await getWorkingHours()).entries()].map(([weekday, day]) => ({ weekday, ...day }));
  await saveWorkingHours(days);
  done('hours-saved', await recordUndo('hours-saved', 'admin', { hours: before }), AVAILABILITY);
}

export async function blockTime(form: FormData) {
  await requireAdmin();
  const date = text(form, 'date');
  const endDate = text(form, 'endDate') || date;
  const allDay = form.get('allDay') === 'on';
  const start = `${date}T${allDay ? '00:00' : text(form, 'from')}`;
  const end = `${endDate}T${allDay ? '23:59' : text(form, 'to')}`;
  if (!isLocalTime(start) || !isLocalTime(end) || start >= end) done('block-invalid', undefined, AVAILABILITY);
  const id = await addBlockedTime(start, end, text(form, 'note').slice(0, 255));
  done('block-saved', await recordUndo('block-added', 'admin', { id }), AVAILABILITY);
}

export async function unblockTime(id: string) {
  await requireAdmin();
  const block = await getBlockedTime(id);
  if (!block) done('block-removed', undefined, AVAILABILITY);
  await removeBlockedTime(id);
  done('block-removed', await recordUndo('block-removed', 'admin', { block }), AVAILABILITY);
}

// ---- One appointment

export async function cancelAppointment(id: string, back: string = PAGE) {
  await requireTeam();
  const booking = await cancelBooking(id);
  if (!booking) done('booking-missing', undefined, back);
  const undo = await recordUndo('booking-cancelled', 'admin', { id });
  done((await tryEmail(() => sendCancelledEmail(booking), 'cancellation')) ? 'cancelled' : 'cancelled-no-email', undo, back);
}

export async function moveAppointment(id: string, back: string, form: FormData) {
  await requireTeam();
  const start = `${text(form, 'date')}T${text(form, 'time')}`;
  if (!isLocalTime(start)) done('move-invalid', undefined, back);
  const before = await getBooking(id);
  const moved = await moveBooking(id, start);
  if (!moved || !before) done('booking-missing', undefined, back);
  if (moved === 'taken') done('move-taken', undefined, back);
  const undo = await recordUndo('booking-moved', 'admin', { id, from: before.start });
  done((await tryEmail(() => sendMovedEmail(moved), 'new time')) ? 'moved' : 'moved-no-email', undo, back);
}

export async function markOutcome(id: string, outcome: 'completed' | 'no-show' | null, back: string) {
  await requireTeam();
  const before = await getBooking(id);
  if (!before) done('booking-missing', undefined, back);
  const result = await setOutcome(id, outcome);
  if (result === 'taken') done('outcome-taken', undefined, back);
  const undo = await recordUndo('outcome', 'admin', { id, outcome: before.outcome });
  // Done before its time ends: that time is free to book again.
  const freed = outcome === 'completed' && before.end > nowAtSalon();
  done(outcome === 'completed' ? (freed ? 'marked-completed-freed' : 'marked-completed') : outcome === 'no-show' ? 'marked-no-show' : 'outcome-cleared', undo, back);
}

// What the client paid at the appointment. Ruth can change it, or set it back to nothing.
export async function recordPayment(id: string, back: string, form: FormData) {
  const user = await requireTeam();
  const before = await getBooking(id);
  if (!before) done('booking-missing', undefined, back);
  const dollars = Number(text(form, 'amount'));
  const method = text(form, 'method');
  if (!Number.isFinite(dollars) || dollars < 0 || dollars > 100000 || !(PAYMENT_METHODS as readonly string[]).includes(method)) {
    done('payment-invalid', undefined, back);
  }
  const cents = Math.round(dollars * 100);
  await recordBalance(id, cents, cents > 0 ? method : null, user.firstName || user.name);
  const undo = await recordUndo('balance', 'admin', { id, cents: before.balancePaidCents, method: before.balanceMethod, by: before.balanceRecordedBy });
  done('payment-saved', undo, back);
}

// One tap for "they paid the rest": records exactly what was still owed, by the way Ruth picked.
export async function markPaidInFull(id: string, back: string, form: FormData) {
  const user = await requireTeam();
  const before = await getBooking(id);
  if (!before) done('booking-missing', undefined, back);
  const method = text(form, 'method');
  if (!(PAYMENT_METHODS as readonly string[]).includes(method)) done('payment-invalid', undefined, back);
  const owed = balanceLeft(before);
  if (owed === 0) done('nothing-owed', undefined, back);
  await recordBalance(id, before.balancePaidCents + owed, method, user.firstName || user.name);
  const undo = await recordUndo('balance', 'admin', { id, cents: before.balancePaidCents, method: before.balanceMethod, by: before.balanceRecordedBy });
  done('paid-in-full', undo, back);
}

// ---- Reschedule requests

export async function approveRequest(id: string, back: string = PAGE) {
  await requireTeam();
  const before = await getBooking(id);
  const result = await approveReschedule(id);
  if (!result.booking) done('booking-missing', undefined, back);
  if (!result.from) {
    // The time went to someone else, or has passed, since the client asked. Their booking stays as it was.
    await declineReschedule(id);
    const sent = await tryEmail(() => sendRescheduleDeclinedEmail(result.booking, 'taken'), 'declined request');
    done(sent ? 'request-taken' : 'request-taken-no-email', undefined, back);
  }
  const undo = await recordUndo('request-approved', 'admin', { id, from: result.from, requested: before?.requestedStart ?? result.booking.start });
  done((await tryEmail(() => sendRescheduleApprovedEmail(result.booking, result.from!), 'approved request')) ? 'approved' : 'approved-no-email', undo, back);
}

export async function declineRequest(id: string, back: string = PAGE) {
  await requireTeam();
  const booking = await declineReschedule(id);
  if (!booking) done('booking-missing', undefined, back);
  const undo = await recordUndo('request-declined', 'admin', { id, requested: booking.requestedStart });
  done((await tryEmail(() => sendRescheduleDeclinedEmail(booking, 'declined'), 'declined request')) ? 'declined' : 'declined-no-email', undo, back);
}

// ---- A booking Ruth adds herself, for a client who booked by message, phone or in person

export async function createBooking(form: FormData) {
  const user = await requireTeam();
  await loadPrices(true);
  const NEW = '/admin/schedule/new/';
  const start = `${text(form, 'date')}T${text(form, 'time')}`;
  const style = findBookable(text(form, 'style'));
  const custom = text(form, 'customStyle').slice(0, 200);
  const email = text(form, 'email').toLowerCase();
  const name = text(form, 'name').slice(0, 170);
  const phone = text(form, 'phone').slice(0, 30);
  const total = Number(text(form, 'total'));
  const deposit = Number(text(form, 'deposit') || '0');
  const depositMethod = text(form, 'depositMethod') || 'none';
  if (!isLocalTime(start) || !name || (!style && !custom)) done('new-invalid', undefined, NEW);
  if (!EMAIL.test(email) || email.length > 255) done('new-email', undefined, NEW);
  if (!Number.isFinite(total) || total < 0 || !Number.isFinite(deposit) || deposit < 0 || deposit > total) done('new-money', undefined, NEW);

  const addOns = style ? priceVisit([style], form.getAll('addOns').map(String)).addOns : [];
  const result = await createManualBooking({
    start,
    typeId: style ? text(form, 'style') : 'custom',
    styleLabel: custom || style!.label,
    addOns,
    totalCents: Math.round(total * 100),
    depositCents: Math.round(deposit * 100),
    depositMethod: deposit > 0 ? depositMethod : 'none',
    clientName: name,
    clientEmail: email,
    clientPhone: phone,
    notes: text(form, 'notes').slice(0, 1000),
    bookedBy: user.firstName || user.name,
  });
  if (result === 'taken') done('new-taken', undefined, NEW);
  const undo = await recordUndo('manual-booked', 'admin', { id: result.id });
  const booking = await getBooking(result.id);
  let message = 'booked';
  if (form.get('emailClient') === 'on' && booking) {
    message = (await tryEmail(() => sendManualBookingEmail(booking), 'booking')) ? 'booked-emailed' : 'booked-no-email';
  }
  done(message, undo, `/admin/schedule/${result.id}/`);
}

// ---- Undo

export async function undoScheduleAction(undoId: string, back: string = PAGE) {
  const user = await requireTeam();
  const undo = await takeUndo<ScheduleUndo>(undoId, 'admin');
  if (!undo) done('undo-expired', undefined, back);
  // Hours and time off are Ruth's, so only she can undo changes to them.
  if (['hours-saved', 'block-added', 'block-removed'].includes(undo.kind) && user.role !== 'admin') notFound();
  const { id, hours, block, from, requested } = undo.payload;

  switch (undo.kind) {
    case 'hours-saved':
      await saveWorkingHours(hours!);
      done('undone', undefined, back);
    case 'block-added':
      await removeBlockedTime(id!);
      done('undone', undefined, back);
    case 'block-removed':
      await addBlockedTime(block!.start, block!.end, block!.note ?? '', block!.id);
      done('undone', undefined, back);
    case 'booking-cancelled': {
      const restored = await restoreBooking(id!);
      if (restored === 'taken') done('undo-taken', undefined, back);
      if (!restored) done('undo-expired', undefined, back);
      done((await tryEmail(() => sendRestoredEmail(restored), 'back on')) ? 'undone-emailed' : 'undone-no-email', undefined, back);
    }
    case 'booking-moved': {
      const moved = await moveBooking(id!, from!);
      if (moved === 'taken') done('undo-taken', undefined, back);
      if (!moved) done('undo-expired', undefined, back);
      done((await tryEmail(() => sendMovedEmail(moved), 'new time')) ? 'undone-emailed' : 'undone-no-email', undefined, back);
    }
    case 'request-approved': {
      const reverted = await unapproveReschedule(id!, from!, requested!);
      if (reverted === 'taken') done('undo-taken', undefined, back);
      if (!reverted) done('undo-expired', undefined, back);
      done((await tryEmail(() => sendMovedEmail(reverted), 'moved back')) ? 'undone-emailed' : 'undone-no-email', undefined, back);
    }
    case 'request-declined':
      if (!(await reopenReschedule(id!, requested!))) done('undo-expired', undefined, back);
      done('undone-request', undefined, back);
    case 'outcome':
      if ((await setOutcome(id!, undo.payload.outcome ?? null)) === 'taken') done('undo-taken', undefined, back);
      done('undone', undefined, back);
    case 'balance':
      await recordBalance(id!, undo.payload.cents ?? 0, undo.payload.method ?? null, undo.payload.by ?? null);
      done('undone', undefined, back);
    case 'manual-booked':
      await deleteManualBooking(id!);
      done('booking-removed', undefined, PAGE);
  }
  done('undo-expired', undefined, back);
}
