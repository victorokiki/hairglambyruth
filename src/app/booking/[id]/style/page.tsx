import Link from 'next/link';
import { openBooking } from '@/app/booking/[id]/access';
import { privateMeta } from '@/components/auth/AuthPage';
import StyleChangeForm from '@/components/StyleChangeForm';
import { bookableList, findBookable, formatCents } from '@/data/services';
import { paidCents } from '@/lib/balance';
import { loadPrices } from '@/lib/prices';
import { formatWhen } from '@/lib/schedule-time';
import { couponTerms, styleBlock } from '@/lib/style-change';
import ClientTabs from '@/components/ClientTabs';

export const metadata = privateMeta('Change your style');

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ key?: string }> };

export default async function ChangeStylePage({ params, searchParams }: Props) {
  const [{ id }, { key }] = await Promise.all([params, searchParams]);
  const bookingKey = typeof key === 'string' ? key : '';
  const booking = await openBooking(id, key);
  const back = `/booking/${id}/${bookingKey ? `?key=${encodeURIComponent(bookingKey)}` : ''}`;

  if (!booking) {
    return (
      <section className="py-[clamp(2rem,5vw,4rem)]">
        <div className="wrap max-w-[40rem]">
          <h1 className="text-[clamp(1.875rem,4.5vw,2.75rem)]">We couldn’t open this booking</h1>
          <p className="mt-4">Use the link in your confirmation email, or log in with the email address you booked with.</p>
          <Link className="btn mt-6" href="/login/">
            Log in
          </Link>
        </div>
      </section>
    );
  }

  await loadPrices();
  const block = styleBlock(booking);
  // The styles they have now, matched back to Ruth's list so the form starts from them.
  const current = booking.styleLabel
    .split(' + ')
    .map((label) => bookableList().find((item) => item.label === label && findBookable(item.id))?.id)
    .filter((style): style is string => Boolean(style));

  return (
    <section className="py-[clamp(2rem,5vw,4rem)]">
      <div className="wrap grid max-w-[40rem] grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere]">
        <Link className="back-link -mb-3 justify-self-start" href={back}>
          Back
        </Link>
        <h1 className="text-[clamp(1.875rem,4.5vw,2.75rem)]">Change your style</h1>
        <div className="glass glass-dim glass-pad">
          <p className="text-soft">Your appointment</p>
          <p className="text-[1.25rem] font-medium">{formatWhen(booking.start)}</p>
          <p className="mt-2">
            Now booked for <b>{booking.styleLabel}</b>
            {booking.addOns.length > 0 && ` with ${booking.addOns.join(', ')}`}, {formatCents(booking.totalCents)} CAD.
          </p>
        </div>

        {block ? (
          <p>
            {block === 'cancelled'
              ? 'This booking was cancelled, so its style can’t be changed.'
              : 'This appointment has already happened, so its style can’t be changed.'}
          </p>
        ) : (
          <div className="glass glass-dim glass-pad">
            <p className="mb-5 text-[0.9375rem] text-soft">
              Your time stays the same. What you’ve paid counts toward the new total.
            </p>
            <StyleChangeForm
              id={booking.id}
              bookingKey={bookingKey}
              current={current}
              currentExtras={booking.addOns}
              paidCents={paidCents(booking)}
              coupon={await couponTerms(booking.couponCode)}
            />
          </div>
        )}

        <p>
          <Link className="btn btn-outline" href={back}>
            Back to your booking
          </Link>
        </p>
      </div>
      <ClientTabs active="overview" />
    </section>
  );
}
