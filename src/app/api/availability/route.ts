import { hasFeature } from '@/lib/platform';
import { NextResponse } from 'next/server';
import { getDays } from '@/lib/schedule';
import { getOffer } from '@/lib/waitlist';

export const dynamic = 'force-dynamic';

// The open start times, and the full days a client can join the waitlist for. Reveals only free times,
// never who has booked. With ?claim=, the time held for that waitlist offer shows as open too.
export async function GET(request: Request) {
  try {
    const claim = new URL(request.url).searchParams.get('claim');
    const offer = claim ? await getOffer(claim).catch(() => null) : null;
    const { days, full } = await getDays(offer?.clientEmail);
    return NextResponse.json(
      {
        days,
        // Full days can only be picked to join the waitlist.
        full: (await hasFeature('waitlist')) ? full : [],
        offer: offer ? { start: offer.offeredStart, until: offer.offerExpiresAt } : null,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    console.error('Could not load open appointment times.');
    return NextResponse.json({ error: 'Unavailable' }, { status: 503 });
  }
}
