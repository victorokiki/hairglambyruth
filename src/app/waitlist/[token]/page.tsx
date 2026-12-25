import Link from 'next/link';
import ClaimOffer from '@/components/ClaimOffer';
import { privateMeta } from '@/components/auth/AuthPage';
import { getOffer } from '@/lib/waitlist';

export const metadata = privateMeta('Your waitlist time');
export const dynamic = 'force-dynamic';

// The link in a waitlist offer email.
export default async function ClaimPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const offer = await getOffer(token).catch(() => null);
  return (
    <section className="py-[clamp(2rem,5vw,4rem)]">
      <div className="wrap max-w-[40rem]">
        {offer?.offeredStart ? (
          <>
            <h1 className="text-[clamp(1.75rem,4vw,2.5rem)]">Your time is held</h1>
            <ClaimOffer token={token} start={offer.offeredStart} styles={offer.cart.styles} addOns={offer.cart.addOns} />
          </>
        ) : (
          <>
            <h1 className="text-[clamp(1.75rem,4vw,2.5rem)]">This time is no longer held</h1>
            <p className="mt-4">The offer ran out or the time was taken. You&rsquo;re still on the waitlist, and we&rsquo;ll email you if another time opens.</p>
            <p className="mt-6">
              <Link className="btn" href="/appointments/">
                See open times
              </Link>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
