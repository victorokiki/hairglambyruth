'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { movePhoto, setPhotoDeleted } from '@/lib/gallery';
import { requireAdmin } from '@/lib/session';
import { getFreshSettings, saveSettings, type Settings } from '@/lib/settings';
import { recordUndo, takeUndo } from '@/lib/undo';

const PAGE = '/admin/website/';

function done(message: string, undo?: string): never {
  revalidatePath('/', 'layout');
  redirect(`${PAGE}?${new URLSearchParams({ message, ...(undo ? { undo } : {}) })}`);
}

const text = (form: FormData, name: string, max: number) => String(form.get(name) ?? '').trim().slice(0, max);

export async function updatePageText(form: FormData) {
  await requireAdmin();
  const before = await getFreshSettings();
  const next: Settings = {
    ...before,
    homeHeadline: text(form, 'homeHeadline', 80),
    homeIntro: text(form, 'homeIntro', 200),
    aboutIntro: text(form, 'aboutIntro', 300),
    aboutStory: text(form, 'aboutStory', 3000),
  };
  if (!next.homeHeadline || !next.homeIntro || !next.aboutIntro) done('text-missing');
  await saveSettings(next);
  done('text-saved', await recordUndo('page-text', 'admin', { settings: before }));
}

export async function deletePhoto(id: string) {
  await requireAdmin();
  await setPhotoDeleted(id, true);
  done('photo-deleted', await recordUndo('photo-deleted', 'admin', { id }));
}

export async function reorderPhoto(id: string, direction: -1 | 1) {
  await requireAdmin();
  await movePhoto(id, direction);
  done('photo-moved', await recordUndo('photo-moved', 'admin', { id, direction: -direction }));
}

export async function undoWebsiteAction(undoId: string) {
  await requireAdmin();
  const undo = await takeUndo<{ settings?: Settings; id?: string; direction?: -1 | 1 }>(undoId, 'admin');
  if (!undo) done('undo-expired');
  if (undo.kind === 'page-text') await saveSettings(undo.payload.settings!);
  if (undo.kind === 'photo-deleted') await setPhotoDeleted(undo.payload.id!, false);
  if (undo.kind === 'photo-moved') await movePhoto(undo.payload.id!, undo.payload.direction!);
  done('undone');
}
