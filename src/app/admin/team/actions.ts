'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { site, siteUrl } from '@/data/site';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { sendEmail } from '@/lib/email';
import { limits } from '@/lib/profile';
import { requireAdmin, requireFeature } from '@/lib/session';
import { addMember, getMember, setRole, signOutEverywhere } from '@/lib/team';
import { recordUndo, takeUndo } from '@/lib/undo';

const PAGE = '/admin/team/';

function done(message: string, undo?: string): never {
  revalidatePath(PAGE);
  redirect(`${PAGE}?${new URLSearchParams({ message, ...(undo ? { undo } : {}) })}`);
}

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

// Ruth adds someone by name and email. They choose their own password from the email they get.
export async function addTeamMember(form: FormData) {
  await requireAdmin();
  await requireFeature('team');
  const firstName = text(form, 'firstName');
  const lastName = text(form, 'lastName');
  const email = text(form, 'email').toLowerCase();
  if (
    !firstName ||
    !lastName ||
    firstName.length > limits.name ||
    lastName.length > limits.name ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 255
  ) {
    done('invalid');
  }
  const result = await addMember(firstName, lastName, email);
  if ('problem' in result) done(result.problem);

  let emailed = true;
  try {
    if (result.isNew) {
      await auth().api.requestPasswordReset({ body: { email, redirectTo: '/reset-password/' } });
    } else {
      await sendEmail(
        email,
        `You've been added to the ${site.name} team`,
        `${site.owner} added you to the ${site.name} team, so you can help with appointments, clients and messages.\n\nLog in at ${siteUrl()}/login/ with your usual password.`,
      );
    }
  } catch {
    console.error('Could not email a new team member.');
    emailed = false;
  }
  done(emailed ? 'added' : 'added-no-email', await recordUndo('member-added', 'admin', { id: result.id, isNew: result.isNew }));
}

// They become a client again, and are signed out everywhere straight away.
export async function removeTeamMember(id: string) {
  await requireAdmin();
  await requireFeature('team');
  const member = await getMember(id);
  if (!member || member.role !== 'staff') done('missing');
  await setRole(id, 'client');
  await signOutEverywhere(id);
  done('removed', await recordUndo('member-removed', 'admin', { id, isNew: false }));
}

export async function undoTeamAction(undoId: string) {
  await requireAdmin();
  await requireFeature('team');
  const undo = await takeUndo<{ id: string; isNew: boolean }>(undoId, 'admin');
  if (!undo) done('undo-expired');
  const { id, isNew } = undo.payload;
  if (undo.kind === 'member-removed') await setRole(id, 'staff');
  if (undo.kind === 'member-added') {
    await signOutEverywhere(id);
    // An account made only for the invite goes away again; someone who was a client stays one.
    if (isNew) await db().query("DELETE FROM `user` WHERE id = ? AND role = 'staff'", [id]);
    else await setRole(id, 'client');
  }
  done('undone');
}
