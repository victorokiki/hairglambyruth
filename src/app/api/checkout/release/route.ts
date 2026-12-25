import { NextResponse } from 'next/server';
import { siteUrl } from '@/data/site';
import { getOrder, releaseOrder } from '@/lib/schedule';
import { stripe } from '@/lib/stripe';

// Stripe's back link. Frees the held times right away, instead of after 30 minutes.
export async function GET(request: Request) {
  const base = siteUrl();
  const id = new URL(request.url).searchParams.get('id');
  const order = id && /^[\w-]{36}$/.test(id) ? await getOrder(id).catch(() => null) : null;
  if (!order) return NextResponse.redirect(`${base}/cart/`, 303);

  if (order.status === 'pending') {
    try {
      if (order.stripeSessionId) await stripe().checkout.sessions.expire(order.stripeSessionId);
      await releaseOrder(order.id);
    } catch {
      // The payment page may already be closed. The times free themselves within 30 minutes either way.
      console.warn(`Could not release order ${order.id} right away.`);
    }
  }
  return NextResponse.redirect(`${base}/cart/?error=left`, 303);
}
