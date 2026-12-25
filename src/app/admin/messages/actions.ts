'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { sendMessageReply } from '@/lib/booking-email';
import { getMessage, saveReply, setDeleted, setRead } from '@/lib/messages';
import { requireTeam } from '@/lib/session';
import { recordUndo, takeUndo } from '@/lib/undo';

const LIST = '/admin/messages/';
const page = (id: string) => `/admin/messages/${id}/`;

function done(path: string, message: string, undo?: string): never {
  revalidatePath('/admin', 'layout');
  redirect(`${path}?${new URLSearchParams({ message, ...(undo ? { undo } : {}) })}`);
}

// An email can't be unsent, so the form asks first instead of offering an undo.
export async function reply(id: string, form: FormData) {
  await requireTeam();
  const message = await getMessage(id);
  if (!message) done(LIST, 'missing');
  const body = String(form.get('body') ?? '').trim().slice(0, 5000);
  if (!body) done(page(id), 'empty');
  const replyId = randomUUID();
  await saveReply(id, body, replyId);
  try {
    await sendMessageReply({ email: message.email, name: message.name }, body, message.body, replyId);
  } catch {
    console.error('Could not send a reply.');
    done(page(id), 'saved-no-email');
  }
  done(page(id), 'sent');
}

export async function markUnread(id: string) {
  await requireTeam();
  await setRead(id, false);
  done(LIST, 'unread', await recordUndo('message-unread', 'admin', { id }));
}

export async function removeMessage(id: string) {
  await requireTeam();
  await setDeleted(id, true);
  done(LIST, 'deleted', await recordUndo('message-deleted', 'admin', { id }));
}

export async function undoMessageAction(undoId: string) {
  await requireTeam();
  const undo = await takeUndo<{ id: string }>(undoId, 'admin');
  if (!undo) done(LIST, 'undo-expired');
  if (undo.kind === 'message-deleted') await setDeleted(undo.payload.id, false);
  if (undo.kind === 'message-unread') await setRead(undo.payload.id, true);
  done(LIST, 'undone');
}
