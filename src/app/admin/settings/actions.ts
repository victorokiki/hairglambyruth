'use server';

import { site } from '@/data/site';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { CHOICES, getFreshSettings, saveSettings, type Settings } from '@/lib/settings';
import { requireAdmin } from '@/lib/session';
import { recordUndo, takeUndo } from '@/lib/undo';

const PAGE = '/admin/settings/';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function done(message: string, undo?: string): never {
  revalidatePath('/', 'layout');
  redirect(`${PAGE}?${new URLSearchParams({ message, ...(undo ? { undo } : {}) })}`);
}

const text = (form: FormData, name: string, max: number) => String(form.get(name) ?? '').trim().slice(0, max);
const choice = (form: FormData, name: keyof typeof CHOICES) => {
  const value = Number(form.get(name));
  return CHOICES[name].includes(value) ? value : null;
};
const link = (value: string) => (!value || /^https:\/\/[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(value) ? value : null);

export async function updateSettings(form: FormData) {
  await requireAdmin();
  const email = text(form, 'email', 255).toLowerCase();
  const instagram = link(text(form, 'instagram', 200));
  const tiktok = link(text(form, 'tiktok', 200));
  const rules = {
    minNoticeHours: choice(form, 'minNoticeHours'),
    bookAheadDays: choice(form, 'bookAheadDays'),
    rescheduleCutoffDays: choice(form, 'rescheduleCutoffDays'),
    maxReschedules: choice(form, 'maxReschedules'),
  };
  if (email && !EMAIL.test(email)) done('bad-email');
  if (instagram === null || tiktok === null) done('bad-link');
  if (Object.values(rules).some((value) => value === null)) done('bad-rule');

  const before = await getFreshSettings();
  const next: Settings = {
    ...before,
    phone: text(form, 'phone', 30),
    email,
    area: text(form, 'area', 120) || site.area,
    appointmentAddress: text(form, 'appointmentAddress', 300),
    hoursText: text(form, 'hoursText', 120),
    instagram,
    tiktok,
    ...(rules as Pick<Settings, 'minNoticeHours' | 'bookAheadDays' | 'rescheduleCutoffDays' | 'maxReschedules'>),
  };
  await saveSettings(next);
  done('saved', await recordUndo('settings', 'admin', { settings: before }));
}

export async function undoSettings(undoId: string) {
  await requireAdmin();
  const undo = await takeUndo<{ settings: Settings }>(undoId, 'admin');
  if (!undo) done('undo-expired');
  await saveSettings(undo.payload.settings);
  done('undone');
}
