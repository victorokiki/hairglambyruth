import { site } from '@/data/site';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PrintReceipt from '@/components/PrintReceipt';
import { privateMeta } from '@/components/auth/AuthPage';
import { clientPayments } from '@/lib/client-account';
import { requireUser } from '@/lib/session';
import { formatCents } from '@/data/services';
export const metadata = privateMeta('Payment receipt');
export default async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const payment = (await clientPayments(user.id, user.email.toLowerCase())).find((p) => p.id === id);
  if (!payment) notFound();
  return <section data-receipt className="wrap max-w-[46rem] py-10"><h1>Payment receipt</h1><div className="glass glass-pad mt-6"><p className="font-semibold">{site.name}</p><dl className="mt-5 grid gap-4">{[
    ['Receipt reference', payment.id], ['Date', payment.date], ['Client', user.name], ['Email', user.email], ['Payment for', payment.label], ['Method', payment.method], ['Amount paid', `${formatCents(payment.cents)} CAD`],
  ].map(([label, value]) => <div key={label}><dt className="text-soft">{label}</dt><dd className="break-words">{value}</dd></div>)}</dl><p className="mt-5 text-sm">This reflects payments recorded by {site.name}. For questions or refunds, contact {site.owner}.</p></div><div className="mt-5 flex flex-wrap gap-4 print:hidden"><PrintReceipt /><Link className="btn btn-outline" href="/account/?view=payments">Back to payments</Link></div></section>;
}
