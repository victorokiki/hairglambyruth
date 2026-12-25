'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { CUSTOM_GROUPS, type CustomGroup, priceCatalogue } from '@/data/services';
import { addCustomStyle, getCatalog, loadPrices, savePrices, setCustomDeleted } from '@/lib/prices';
import { requireAdmin } from '@/lib/session';
import { recordUndo, takeUndo } from '@/lib/undo';

const PAGE = '/admin/services/';

function done(message: string, undo?: string): never {
  revalidatePath('/', 'layout');
  redirect(`${PAGE}?${new URLSearchParams({ message, ...(undo ? { undo } : {}) })}`);
}

// Saves every price and which items show on the website. Only prices that differ from the starting
// price are stored, so the code's prices stay the reference.
export async function updatePrices(form: FormData) {
  await requireAdmin();
  await loadPrices();
  const changed: Record<string, number> = {};
  const hidden: string[] = [];
  for (const item of priceCatalogue()) {
    // Anything not on the form, such as a style added in another tab since this page opened, keeps
    // its current price and visibility rather than being read as $0 and hidden.
    if (!form.has(`price:${item.key}`)) {
      if (item.price !== item.starting) changed[item.key] = item.price;
      if (item.hidden) hidden.push(item.key);
      continue;
    }
    const value = Number(form.get(`price:${item.key}`));
    if (!Number.isInteger(value) || value < 0 || value > 5000) done('bad-price');
    if (value !== item.starting) changed[item.key] = value;
    if (form.get(`shown:${item.key}`) !== 'on') hidden.push(item.key);
  }
  const before = await getCatalog();
  await savePrices(changed, hidden);
  done('saved', await recordUndo('prices', 'admin', { prices: before.prices, hidden: before.hidden }));
}

export async function addStyle(form: FormData) {
  await requireAdmin();
  const name = String(form.get('name') ?? '').trim().slice(0, 80);
  const group = String(form.get('group') ?? '') as CustomGroup;
  const price = Number(form.get('price'));
  const note = String(form.get('note') ?? '').trim().slice(0, 500) || null;
  if (!name || !(group in CUSTOM_GROUPS) || !Number.isInteger(price) || price < 0 || price > 5000) done('bad-style');
  const id = await addCustomStyle({ name, group, price, note });
  done('style-added', await recordUndo('style-added', 'admin', { id }));
}

export async function deleteStyle(id: number) {
  await requireAdmin();
  await setCustomDeleted(id, true);
  done('style-deleted', await recordUndo('style-deleted', 'admin', { id }));
}

export async function undoPrices(undoId: string) {
  await requireAdmin();
  const undo = await takeUndo<{ prices?: Record<string, number>; hidden?: string[]; id?: number }>(undoId, 'admin');
  if (!undo) done('undo-expired');
  if (undo.kind === 'prices') await savePrices(undo.payload.prices ?? {}, undo.payload.hidden ?? []);
  if (undo.kind === 'style-added') await setCustomDeleted(undo.payload.id!, true);
  if (undo.kind === 'style-deleted') await setCustomDeleted(undo.payload.id!, false);
  done('undone');
}
