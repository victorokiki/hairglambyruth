'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { setPickedUp } from '@/lib/admin';
import { requireTeam } from '@/lib/session';
import { recordUndo, takeUndo } from '@/lib/undo';

export async function markPickedUp(orderId: string) {
  await requireTeam();
  await setPickedUp(orderId, true);
  const undo = await recordUndo('picked-up', 'admin', { orderId });
  revalidatePath('/admin/');
  redirect(`/admin/?${new URLSearchParams({ message: 'picked-up', undo })}`);
}

export async function undoPickup(undoId: string) {
  await requireTeam();
  const undo = await takeUndo<{ orderId: string }>(undoId, 'admin');
  if (undo) await setPickedUp(undo.payload.orderId, false);
  revalidatePath('/admin/');
  redirect(`/admin/?message=${undo ? 'undone' : 'undo-expired'}`);
}
