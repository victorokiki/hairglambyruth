'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { setVip, vipEmails } from '@/lib/admin';
import { requireTeam } from '@/lib/session';
import { recordUndo, takeUndo } from '@/lib/undo';

const page = (email: string) => `/admin/clients/${encodeURIComponent(email)}/`;

// Ruth and her team can tag a client VIP. Undo puts it back.
export async function toggleVip(email: string, vip: boolean) {
  await requireTeam();
  const key = email.toLowerCase();
  const before = (await vipEmails()).has(key);
  await setVip(key, vip);
  const undo = await recordUndo('client-vip', 'admin', { email: key, vip: before });
  revalidatePath('/admin/clients/', 'layout');
  redirect(`${page(key)}?${new URLSearchParams({ client: vip ? 'vip-on' : 'vip-off', undo })}`);
}

export async function undoVip(email: string, undoId: string) {
  await requireTeam();
  const undo = await takeUndo<{ email: string; vip: boolean }>(undoId, 'admin');
  if (undo?.kind === 'client-vip') await setVip(undo.payload.email, undo.payload.vip);
  revalidatePath('/admin/clients/', 'layout');
  redirect(`${page(email)}?client=${undo ? 'undone' : 'undo-expired'}`);
}
