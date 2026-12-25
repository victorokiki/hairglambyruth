import type { RowDataPacket } from 'mysql2/promise';
import { notFound, redirect } from 'next/navigation';
import { privateMeta } from '@/components/auth/AuthPage';
import ClientsView from '@/components/admin/ClientsView';
import { getClient } from '@/lib/admin';
import { db } from '@/lib/db';
import { requireTeam } from '@/lib/session';

export const metadata = privateMeta('Client');

type Params = { q?: string; filter?: string; page?: string; show?: string; note?: string; client?: string; undo?: string };

// One client, chosen in the Clients screen. Found by email, so it works for clients without an account.
// Older links by account ID still work.
export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Params> }) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  // What a client has spent is a money total, which only Ruth sees.
  const owner = (await requireTeam()).role === 'admin';
  let key = id;
  try {
    key = decodeURIComponent(id);
  } catch {
    notFound();
  }
  if (!key.includes('@')) {
    const [users] = await db().query<RowDataPacket[]>('SELECT email FROM `user` WHERE id = ?', [key]);
    if (!users[0]) notFound();
    redirect(`/admin/clients/${encodeURIComponent(String(users[0].email).toLowerCase())}/`);
  }
  const email = key.toLowerCase();
  if (!(await getClient(email))) notFound();
  return <ClientsView selectedEmail={email} params={search} owner={owner} />;
}
