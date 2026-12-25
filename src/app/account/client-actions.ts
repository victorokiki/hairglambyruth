'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { saveMessage } from '@/lib/messages';
import { requireUser } from '@/lib/session';

export async function sendClientMessage(form: FormData) {
  const user = await requireUser();
  const body = String(form.get('message') ?? '').trim();
  if (!body || body.length > 3000) redirect('/account/?view=messages&error=message');
  try {
    await saveMessage({ name: user.name, email: user.email.toLowerCase(), phone: user.phone ?? '', body });
  } catch {
    redirect('/account/?view=messages&error=unavailable');
  }
  revalidatePath('/admin/messages/');
  redirect('/account/?view=messages&sent=1');
}

export async function markClientMessagesRead() {
  const user = await requireUser();
  await db().query(`INSERT IGNORE INTO client_reply_read (replyId, email, readAt)
    SELECT r.id, ?, NOW(3) FROM message_reply r JOIN contact_message m ON m.id = r.messageId
    WHERE LOWER(m.email) = ? AND m.deletedAt IS NULL`, [user.email.toLowerCase(), user.email.toLowerCase()]);
  revalidatePath('/account/');
}

// ---- Waitlist

export async function leaveClientWaitlist(id: string) {
  const user = await requireUser();
  const { clientWaitlist, removeEntry } = await import('@/lib/waitlist');
  const mine = (await clientWaitlist(user.id, user.email)).some((entry) => entry.id === id);
  if (!mine) redirect('/account/?waitlist=missing');
  const left = await removeEntry(id);
  if (left?.status === 'offered') {
    const { scheduleChanged } = await import('@/lib/schedule');
    await scheduleChanged();
  }
  const { recordUndo } = await import('@/lib/undo');
  const undo = await recordUndo('waitlist-left', `client:${user.id}`, { id });
  revalidatePath('/account/');
  redirect(`/account/?waitlist=left&undo=${undo}`);
}

export async function undoLeaveWaitlist(undoId: string) {
  const user = await requireUser();
  const { takeUndo } = await import('@/lib/undo');
  const undo = await takeUndo<{ id: string }>(undoId, `client:${user.id}`);
  const { restoreEntry } = await import('@/lib/waitlist');
  const back = undo?.kind === 'waitlist-left' && (await restoreEntry(undo.payload.id));
  if (back) {
    const { scheduleChanged } = await import('@/lib/schedule');
    await scheduleChanged();
  }
  revalidatePath('/account/');
  redirect(`/account/?waitlist=${back ? 'rejoined' : 'expired'}`);
}
