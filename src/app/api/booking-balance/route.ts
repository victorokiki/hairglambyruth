import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { openBooking } from '@/app/booking/[id]/access';
import { formatCents } from '@/data/services';
import { site, siteUrl } from '@/data/site';
import { balanceDue } from '@/lib/balance';
import { formatWhen } from '@/lib/schedule-time';
import { startBalancePayment, styleBlock } from '@/lib/style-change';
import { stripe } from '@/lib/stripe';

const PAYMENT_PAGE_MINUTES = 30;

// Sends a client to Stripe to pay what's left on an upcoming booking. The amount comes from the
// booking, never the browser.
export async function POST(request: Request) {
  const base = siteUrl();
  const form = await request.formData().catch(() => null);
  const id = String(form?.get('id') ?? '');
  const key = String(form?.get('key') ?? '');
  const page = (result: string) =>
    NextResponse.redirect(`${base}/booking/${id}/?${new URLSearchParams({ ...(key ? { key } : {}), result })}`, 303);

  const booking = await openBooking(id, key).catch(() => null);
  if (!booking) return page('missing');
  if (styleBlock(booking)) return page('pay-closed');
  const cents = balanceDue(booking);
  // Stripe can't take less than 50 cents, so a few cents left are paid at the appointment.
  if (cents < 50) return page('nothing-due');

  try {
    const back = `${base}/booking/${id}/?${key ? `key=${encodeURIComponent(key)}&` : ''}`;
    const session = await stripe().checkout.sessions.create({
      mode: 'payment',
      customer_email: booking.clientEmail,
      expires_at: Math.floor(Date.now() / 1000) + PAYMENT_PAGE_MINUTES * 60,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'cad',
            unit_amount: cents,
            product_data: { name: `Balance: ${booking.styleLabel}`, description: `${formatWhen(booking.start)}. Pays the ${formatCents(cents)} left on your visit.` },
          },
        },
      ],
      metadata: { balance_booking: booking.id },
      payment_intent_data: { description: `${site.name} balance ${booking.id}`, metadata: { balance_booking: booking.id } },
      integration_identifier: 'hairglam-deposit-qzmtrwkd',
      success_url: `${back}result=paying`,
      cancel_url: `${back}result=pay-cancelled`,
    });
    if (!session.url) throw new Error('Stripe returned a session with no URL.');
    await startBalancePayment(booking.id, session.id, cents);
    return NextResponse.redirect(session.url, 303);
  } catch (error) {
    const detail = error instanceof Stripe.errors.StripeError ? `${error.type} ${error.requestId ?? ''}` : error instanceof Error ? error.message : 'unknown error';
    console.error(`Could not start a balance payment for booking ${id}: ${detail}`);
    return page('pay-failed');
  }
}
