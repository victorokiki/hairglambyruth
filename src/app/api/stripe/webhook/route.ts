import type Stripe from 'stripe';
import { sendConflictEmail, sendOrderEmails } from '@/lib/booking-email';
import { confirmPaidOrder, extendOrderHold, getOrderBySession, releaseOrder, scheduleChanged } from '@/lib/schedule';
import { stripe } from '@/lib/stripe';
import { dropBalancePayment, recordBalancePayment } from '@/lib/style-change';

// Stripe's record of each payment. The signature check proves a request really came from Stripe.
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error('STRIPE_WEBHOOK_SECRET is not set.');
    // A failure status makes Stripe retry, so no payment is lost while this gets fixed.
    return new Response('Webhook not configured', { status: 500 });
  }

  // The signature covers the exact bytes Stripe sent, so read the body before anything parses it.
  const body = await request.text();
  const signature = request.headers.get('stripe-signature') ?? '';

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, signature, secret);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        // A client paying what's left on a booking, rather than a new order.
        if (event.data.object.metadata?.balance_booking) {
          if (event.data.object.payment_status !== 'unpaid') {
            const booking = await recordBalancePayment(event.data.object.id);
            if (booking) console.info(`Balance paid online for booking ${booking.id}: ${event.data.object.amount_total}`);
          }
          break;
        }
        // Delayed payment methods complete checkout before the money arrives, so check it was paid.
        if (event.data.object.payment_status === 'unpaid') await extendOrderHold(event.data.object.id);
        else await recordPayment(event.data.object);
        break;
      case 'checkout.session.async_payment_failed':
      case 'checkout.session.expired': {
        if (event.data.object.metadata?.balance_booking) {
          await dropBalancePayment(event.data.object.id);
          break;
        }
        const found = await getOrderBySession(event.data.object.id);
        if (found) await releaseOrder(found.order.id);
        break;
      }
    }
  } catch (error) {
    console.error(`Could not process Stripe event ${event.id}: ${error}`);
    // A failure status makes Stripe send this event again later.
    return new Response('Could not process event', { status: 500 });
  }

  return new Response(null, { status: 204 });
}

// Stripe can send the same event twice, so anything added here must be safe to repeat.
// Logs no names or emails.
async function recordPayment(session: Stripe.Checkout.Session) {
  const result = await confirmPaidOrder(session.id);
  // Ignores anything else paid on this Stripe account, such as a payment link.
  if (!result) return;
  const { order, bookings, conflicts } = result;
  for (const booking of conflicts) {
    await sendConflictEmail(booking);
    console.error(`Booking ${booking.id} was paid after its time was taken.`);
  }
  const kept = bookings.filter((booking) => !conflicts.some((conflict) => conflict.id === booking.id));
  if (kept.length > 0 || order.products.length > 0) await sendOrderEmails(order, kept);
  console.info(`Order paid: ${order.id}, ${session.amount_total} ${session.currency}`);
  // A client who joined the waitlist for this day is done waiting.
  if (bookings.length) await scheduleChanged();
}
