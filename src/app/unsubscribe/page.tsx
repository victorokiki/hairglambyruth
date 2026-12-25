import Link from 'next/link';
import { privateMeta } from '@/components/auth/AuthPage';
import { site } from '@/data/site';
import { isOptedOut, isUnsubscribeKey, optIn, optOut } from '@/lib/unsubscribe';
import { redirect } from 'next/navigation';

export const metadata = privateMeta('Unsubscribe');

type Props = { searchParams: Promise<{ e?: string; k?: string; done?: string }> };

const back = (email: string, key: string, done: string) => redirect(`/unsubscribe/?${new URLSearchParams({ e: email, k: key, done })}`);

async function leave(email: string, key: string) {
  'use server';
  if (!isUnsubscribeKey(email, key)) return;
  await optOut(email);
  back(email, key, 'out');
}

// The undo: they can change their mind straight away.
async function rejoin(email: string, key: string) {
  'use server';
  if (!isUnsubscribeKey(email, key)) return;
  await optIn(email);
  back(email, key, 'in');
}

export default async function Unsubscribe({ searchParams }: Props) {
  const { e, k, done } = await searchParams;
  const valid = isUnsubscribeKey(e, k);
  const email = valid ? (e as string) : '';
  const key = valid ? (k as string) : '';
  const out = valid && (await isOptedOut(email));

  return (
    <section className="py-[clamp(2rem,5vw,4rem)]">
      <div className="wrap grid max-w-[36rem] gap-5 [overflow-wrap:anywhere]">
        <h1 className="text-[clamp(1.875rem,4.5vw,2.75rem)]">{!valid ? 'This link doesn’t work' : out ? 'You’re unsubscribed' : 'Offer emails'}</h1>
        {!valid && (
          <p>
            Use the unsubscribe link in the email you received, or message {site.owner} on <a href={site.instagram}>Instagram</a> to be taken
            off the list.
          </p>
        )}
        {valid && out && (
          <>
            <p role="status">
              {email} won’t get offers from {site.name} any more. Emails about your own bookings still come as usual.
            </p>
            <form action={rejoin.bind(null, email, key)}>
              <button className="btn btn-outline" type="submit">
                Undo
              </button>
            </form>
          </>
        )}
        {valid && !out && (
          <>
            <p role={done === 'in' ? 'status' : undefined}>
              {done === 'in' ? `Done. ${email} will get offers again.` : `Stop offer emails to ${email}? Emails about your bookings still come.`}
            </p>
            <form action={leave.bind(null, email, key)}>
              <button className="btn" type="submit">
                Unsubscribe
              </button>
            </form>
          </>
        )}
        <p>
          <Link href="/">Back to home</Link>
        </p>
      </div>
    </section>
  );
}
