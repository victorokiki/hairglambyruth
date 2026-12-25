'use server';

import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { limits } from '@/lib/profile';
import { requireTeam } from '@/lib/session';
import { recordUndo, takeUndo } from '@/lib/undo';

// Notes belong to the client's email, so clients who booked without an account can have them too.

export type NoteState = { error?: string; added?: number; undo?: string };

const clientPage = (email: string) => `/admin/clients/${encodeURIComponent(email)}/`;

export async function addNote(email: string, _previous: NoteState, form: FormData): Promise<NoteState> {
  await requireTeam();

  const body = String(form.get('body') ?? '').trim();
  if (!body) return { error: 'Write a note first.' };
  if (body.length > limits.clientNote) return { error: `Notes can be up to ${limits.clientNote} characters.` };

  const noteId = randomUUID();
  try {
    const [users] = await db().query<RowDataPacket[]>('SELECT id FROM `user` WHERE LOWER(email) = ?', [email]);
    // The time comes from here because the database's own clock may use another time zone.
    await db().query('INSERT INTO `client_note` (`id`, `userId`, `email`, `body`, `createdAt`) VALUES (?, ?, ?, ?, ?)', [
      noteId,
      users[0]?.id ?? null,
      email,
      body,
      new Date(),
    ]);
  } catch {
    return { error: 'We couldn’t save that note. Please try again.' };
  }

  revalidatePath(clientPage(email));
  return { added: Date.now(), undo: await recordUndo('note-added', 'admin', { email, noteId }) };
}

// Hidden rather than removed, so Undo can bring it back.
export async function deleteNote(email: string, noteId: string) {
  await requireTeam();
  await db().query('UPDATE `client_note` SET `deletedAt` = ? WHERE `id` = ? AND `email` = ?', [new Date(), noteId, email]);
  const undo = await recordUndo('note-deleted', 'admin', { email, noteId });
  revalidatePath(clientPage(email));
  redirect(`${clientPage(email)}?${new URLSearchParams({ show: 'notes', note: 'deleted', undo })}`);
}

export async function undoNoteAction(email: string, undoId: string) {
  await requireTeam();
  const undo = await takeUndo<{ email: string; noteId: string }>(undoId, 'admin');
  let result = 'undo-expired';
  if (undo && undo.payload.email === email) {
    const deletedAt = undo.kind === 'note-added' ? new Date() : null;
    await db().query('UPDATE `client_note` SET `deletedAt` = ? WHERE `id` = ? AND `email` = ?', [deletedAt, undo.payload.noteId, email]);
    result = 'undone';
  }
  revalidatePath(clientPage(email));
  redirect(`${clientPage(email)}?show=notes&note=${result}`);
}
