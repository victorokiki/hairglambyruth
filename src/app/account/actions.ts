'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { profileProblem } from '@/lib/profile';
import { requireUser } from '@/lib/session';

type ProfileValues = { firstName: string; lastName: string; phone: string; hairNotes: string };
// previous: what the details were before this save, so Undo can put them back. version remounts the form.
export type ProfileState = { error?: string; saved?: boolean; previous?: ProfileValues; version?: number };

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

export async function saveProfile(_previous: ProfileState, form: FormData): Promise<ProfileState> {
  const user = await requireUser();
  const previous: ProfileValues = {
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    phone: user.phone ?? '',
    hairNotes: user.hairNotes ?? '',
  };

  const firstName = text(form, 'firstName');
  const lastName = text(form, 'lastName');
  const phone = text(form, 'phone');
  const hairNotes = text(form, 'hairNotes');

  const problem = profileProblem({ firstName, lastName, phone, hairNotes });
  if (problem) return { error: problem };

  try {
    await auth().api.updateUser({
      headers: await headers(),
      body: { name: `${firstName} ${lastName}`, firstName, lastName, phone, hairNotes },
    });
  } catch {
    return { error: 'We couldn’t save your details. Please try again.' };
  }

  revalidatePath('/account/');
  return { saved: true, previous, version: Date.now() };
}

export async function signOut() {
  await auth().api.signOut({ headers: await headers() });
  redirect('/');
}
