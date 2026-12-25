import type { Metadata } from 'next';
import Link from 'next/link';
import BookingDetails from '@/components/BookingDetails';
import ClearCart from '@/components/ClearCart';
import { formatCents } from '@/data/services';
import { site } from '@/data/site';
import { confirmPaidOrder, getOrderBySession, scheduleChanged, type Booking, type Order } from '@/lib/schedule';
import { formatDay, formatTime } from '@/lib/schedule-time';
import { stripe } from '@/lib/stripe';

export const metadata: Metadata = {
  title: `Your Order | ${site.name}`,
  robots: { index: false, follow: false },
};

type Result =
  | { state: 'confirmed' | 'processing'; order: Order; bookings: Booking[]; conflicts: Booking[] }
  | { state: 'not-found' | 'unavailable' };

// Asks Stripe directly, because anyone can type a thank-you address into their browser.
async function lookUp(sessionId: unknown): Promise<Result> {
  if (typeof sessionId !== 'string' || !/^cs_(test|live)_\w+$/.test(sessionId)) return { state: 'not-found' };
  try {
    const session = await stripe().checkout.sessions.retrieve(sessionId);
    if (session.payment_status === 'unpaid') {
      const found = session.status === 'complete' ? await getOrderBySession(sessionId) : null;
      return found ? { state: 'processing', ...found, conflicts: [] } : { state: 'not-found' };
    }
    const result = await confirmPaidOrder(sessionId);
    // Done waiting, if they were on the waitlist for this day.
    if (result?.bookings.length) await scheduleChanged();
    return result ? { state: 'confirmed', ...result } : { state: 'not-found' };
  } catch (error) {
    if (error instanceof Error && 'statusCode' in error && error.statusCode === 404) return { state: 'not-found' };
    console.error('Could not check an order with Stripe.');
    return { state: 'unavailable' };
  }
}

const messages = {
  'not-found': {
    title: 'We couldn’t find that order',
    body: `If you’ve already paid, message ${site.owner} on Instagram.`,
  },
  unavailable: {
    title: 'We couldn’t check your order',
    body: 'If you’ve paid, it’s safe. Reload this page in a minute to see your order.',
  },
};

export default async function Confirmed({ searchParams }: { searchParams: Promise<{ session_id?: string | string[] }> }) {
  const { session_id } = await searchParams;
  const result = await lookUp(session_id);

  if (result.state !== 'confirmed' && result.state !== 'processing') {
    const message = messages[result.state];
    return (
      <section className="pt-[clamp(1rem,3vw,2.5rem)]">
        <div className="wrap max-w-[40rem] [overflow-wrap:anywhere]">
          <h1 className="text-[clamp(1.875rem,4.5vw,2.75rem)]">{message.title}</h1>
          <p className="mt-4">{message.body}</p>
          <p className="mt-6 flex flex-wrap gap-3">
            <a className="btn" href={site.instagram}>
              Message on Instagram
            </a>
          </p>
        </div>
      </section>
    );
  }

  const { order, bookings, conflicts } = result;
  const confirmed = result.state === 'confirmed';
  const kept = bookings.filter((booking) => !conflicts.some((conflict) => conflict.id === booking.id));
  const held = bookings.length > 0;

  return (
    <section className="pt-[clamp(1rem,3vw,2.5rem)]">
      <ClearCart />
      <div className="wrap max-w-[40rem] [overflow-wrap:anywhere]">
        <h1 className="text-[clamp(1.875rem,4.5vw,2.75rem)]">
          {!confirmed ? (held ? 'Your time is held' : 'Your order is processing') : held ? 'You’re booked' : 'Thank you for your order'}
        </h1>
        <p className="lede mt-3">
          {confirmed ? `We've emailed the details to ${order.clientEmail}.` : 'Your payment is still processing. We’ll email you when it clears.'}
        </p>

        {conflicts.length > 0 && (
          <div role="alert" className="glass glass-dim glass-pad mt-6">
            <p className="font-semibold text-alert">We need to find you a new time</p>
            <p className="mt-2">
              Your deposit is paid, but {conflicts.map((booking) => `${formatDay(booking.start)} at ${formatTime(booking.start)}`).join(' and ')} was
              taken before your payment finished. {site.owner} has been told and will contact you to choose another time.
            </p>
          </div>
        )}

        {kept.map((booking) => (
          <div key={booking.id} className="glass glass-dim glass-pad mt-6">
            <p className="text-[1.375rem] font-semibold">{formatDay(booking.start)}</p>
            <p className="text-[1.125rem]">{formatTime(booking.start)}</p>
            <div className="mt-5 border-t border-ink/18 pt-4">
              <BookingDetails booking={booking} />
            </div>
          </div>
        ))}

        {order.products.length > 0 && (
          <div className="glass glass-dim glass-pad mt-6">
            <h2 className="text-[1.25rem]">Products</h2>
            <ul className="mt-3 grid gap-2">
              {order.products.map((product) => (
                <li key={product.id} className="flex justify-between gap-4">
                  <span>
                    {product.quantity} × {product.name}
                  </span>
                  <span>{formatCents(product.priceCents * product.quantity)} CAD</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[0.9375rem] text-soft">Pick up at your appointment, or message {site.owner} to arrange a time.</p>
          </div>
        )}

        <p className="mt-5">
          Need to change something? Reply to your confirmation email, or message {site.owner} on <a href={site.instagram}>Instagram</a>.
        </p>
        <p className="mt-5">
          <Link className="btn btn-outline" href="/">
            Back to home
          </Link>
        </p>
      </div>
    </section>
  );
}
