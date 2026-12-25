import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import type { Feature } from '@/lib/features';
import { hasFeature } from '@/lib/platform';

export async function currentUser() {
  // Reading the request first tells Next.js these pages can't be built ahead of time, so builds need no database.
  const requestHeaders = await headers();
  const session = await auth().api.getSession({ headers: requestHeaders });
  return session?.user ?? null;
}

// For booking and payment, which must keep working if the accounts database is down.
export async function currentUserIfAvailable() {
  try {
    return await currentUser();
  } catch {
    console.error('Could not check the signed-in client.');
    return null;
  }
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect('/login/');
  return user;
}

// Roles: 'admin' is Ruth, the owner. 'staff' is a team member she added. Everyone else is a client.
export type TeamRole = 'admin' | 'staff';
export const isTeam = (role: unknown): role is TeamRole => role === 'admin' || role === 'staff';

// Ruth only: money, prices, the website, settings and the team. This is the default for anything in
// the admin, so a page that forgets to say otherwise stays Ruth's. Anyone else gets "not found".
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== 'admin') notFound();
  return user;
}

// Ruth and her team: the day-to-day work of appointments, clients and messages.
export async function requireTeam() {
  const user = await requireUser();
  if (!isTeam(user.role)) notFound();
  // With the team feature off, only the owner gets in. Members keep their role for when it's back on.
  if (user.role === 'staff' && !(await hasFeature('team'))) notFound();
  return user;
}

// For pages and actions that belong to a feature the super admin can turn off.
export async function requireFeature(feature: Feature) {
  if (!(await hasFeature(feature))) notFound();
}
