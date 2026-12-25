import { privateMeta } from '@/components/auth/AuthPage';
import ClientsView from '@/components/admin/ClientsView';
import { requireTeam } from '@/lib/session';

export const metadata = privateMeta('Clients');

type Params = { q?: string; filter?: string; page?: string; show?: string };

export default async function Clients({ searchParams }: { searchParams: Promise<Params> }) {
  // What clients have spent is a money total, which only Ruth sees.
  const owner = (await requireTeam()).role === 'admin';
  return <ClientsView selectedEmail={null} params={await searchParams} owner={owner} />;
}
