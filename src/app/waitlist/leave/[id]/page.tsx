import Link from 'next/link';
import { privateMeta } from '@/components/auth/AuthPage';
import Notice from '@/components/Notice';
import { formatDay } from '@/lib/schedule-time';
import { getEntry, PARTS } from '@/lib/waitlist';
import { leaveWaitlist, rejoinWaitlist } from './actions';

export const metadata = privateMeta('Leave the waitlist');
export const dynamic = 'force-dynamic';

// The link in every waitlist email. The id is long and random, so only the person emailed has it.
export default async function LeavePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ result?: string }> }) {
  const [{ id }, { result }] = await Promise.all([params, searchParams]);
  const entry = await getEntry(id).catch(() => null);
  const day = entry ? formatDay(`${entry.day}T00:00`) : '';
  const waiting = entry && (entry.status === 'waiting' || entry.status === 'offered');

  return (
    <section className="py-[clamp(2rem,5vw,4rem)]">
      <div className="wrap grid max-w-[40rem] gap-5">
        {result === 'left' && <Notice text="You’ve left the waitlist." undo={rejoinWaitlist.bind(null, id)} />}
        {result === 'rejoined' && <Notice text="You’re back on the waitlist." />}
        {result === 'expired' && <Notice text="That day has passed, so you can’t rejoin." bad />}
        {!entry ? (
          <>
            <h1 className="text-[clamp(1.75rem,4vw,2.5rem)]">We couldn&rsquo;t find that waitlist</h1>
            <p>
              <Link href="/appointments/">Book an appointment</Link>
            </p>
          </>
        ) : waiting ? (
          <>
            <h1 className="text-[clamp(1.75rem,4vw,2.5rem)]">Your waitlist</h1>
            <div className="glass glass-dim glass-pad">
              <p className="font-medium">{day}</p>
              <p className="text-soft">
                {PARTS[entry.part]} · {entry.styleLabel}
              </p>
              <form className="mt-4" action={leaveWaitlist.bind(null, id)}>
                <button className="btn btn-outline" type="submit">
                  Leave the waitlist
                </button>
              </form>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-[clamp(1.75rem,4vw,2.5rem)]">You&rsquo;re not on the waitlist</h1>
            <p>
              {entry.status === 'booked' ? `You booked ${day}.` : `You left the waitlist for ${day}.`}{' '}
              <Link href="/appointments/">Book an appointment</Link>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
