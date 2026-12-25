import { getPlatform } from '@/lib/platform';
import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { findProduct, MAX_QUANTITY } from '@/data/products';
import { type Bookable, findBookable, formatCents, MAX_STYLES, priceVisit } from '@/data/services';
import { site, siteUrl } from '@/data/site';
import { applyCoupon, describeDiscount } from '@/lib/coupon-math';
import { checkCoupon, type Coupon } from '@/lib/coupons';
import { loadPrices } from '@/lib/prices';
import { limits } from '@/lib/profile';
import { attachOrderSession, holdOrder, type NewOrder, releaseOrder } from '@/lib/schedule';
import { formatWhen, isLocalTime } from '@/lib/schedule-time';
import { currentUserIfAvailable } from '@/lib/session';
import { stripe } from '@/lib/stripe';

const PAYMENT_PAGE_MINUTES = 30;
const NOTES_LIMIT = 1000;

// Works out the order again from what we list. Anything the browser sent that we don't list is refused.
// Returns 'time' when styles have no time yet.
type ParsedCart = { bookings: Omit<NewOrder['bookings'][number], 'discountCents'>[]; products: NewOrder['products'] };

function parseCart(raw: unknown): ParsedCart | 'time' | null {
  let cart: { styles?: unknown; addOns?: unknown; start?: unknown; products?: unknown };
  try {
    cart = JSON.parse(String(raw));
  } catch {
    return null;
  }
  if (!cart || !Array.isArray(cart.styles) || !Array.isArray(cart.addOns) || !Array.isArray(cart.products)) return null;
  if (cart.styles.length > MAX_STYLES || cart.products.length > 50 || new Set(cart.styles).size !== cart.styles.length) return null;

  const services: Bookable[] = [];
  for (const id of cart.styles) {
    const service = findBookable(id);
    if (!service) return null;
    services.push(service);
  }

  const bookings: ParsedCart['bookings'] = [];
  if (services.length > 0) {
    if (!isLocalTime(cart.start)) return 'time';
    const names = cart.addOns.map(String);
    const { addOns, total, deposit } = priceVisit(services, names);
    if (addOns.length !== names.length) return null;
    bookings.push({
      start: cart.start,
      typeId: String(cart.styles[0]),
      styleLabel: services.map((service) => service.label).join(' + '),
      addOns,
      totalCents: total * 100,
      depositCents: deposit,
    });
  }

  const products: NewOrder['products'] = [];
  for (const item of cart.products) {
    const product = findProduct(item?.id);
    if (!product || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY) return null;
    if (products.some((line) => line.id === product.id)) return null;
    products.push({ id: product.id, name: product.name, quantity: item.quantity, priceCents: product.price * 100 });
  }
  return { bookings, products };
}

// Holds every chosen time for this client, then sends them to Stripe's page to pay.
export async function POST(request: Request) {
  const base = siteUrl();
  const back = (error: string) => NextResponse.redirect(`${base}/cart/?error=${error}`, 303);

  const platform = await getPlatform();
  // The cart is closed too while the site is paused, so this shows the paused page.
  if (platform.status === 'suspended') return back('unavailable');

  const form = await request.formData().catch(() => null);
  if (!form) return back('changed');
  const text = (name: string) => String(form.get(name) ?? '').trim();
  // No payment without agreeing to the Terms and Refund policy, even if the page is skipped.
  if (text('terms') !== 'yes') return back('terms');

  // Ruth's current prices, so the charge matches what the cart showed.
  await loadPrices(true);
  const cart = parseCart(form.get('cart'));
  if (!cart) return back('changed');
  if (cart === 'time') return back('time');
  if (cart.products.length > 0 && platform.off.includes('shop')) return back('changed');
  if (cart.bookings.length === 0 && cart.products.length === 0) return back('empty');

  const firstName = text('firstName');
  const lastName = text('lastName');
  const email = text('email').toLowerCase();
  const phone = text('phone');
  if (
    !firstName ||
    !lastName ||
    firstName.length > limits.name ||
    lastName.length > limits.name ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 255 ||
    !phone ||
    phone.length > limits.phone
  ) {
    return back('details');
  }

  // A code is checked again here with the email they're paying with, whatever the cart showed.
  let coupon: Coupon | null = null;
  if (text('coupon')) {
    const checked = await checkCoupon(text('coupon'), email).catch(() => null);
    if (!checked) return back('unavailable');
    if ('problem' in checked) return back(`coupon-${checked.problem}`);
    coupon = checked.coupon;
  }
  const visitCents = cart.bookings.reduce((sum, booking) => sum + booking.totalCents, 0);
  const productsCents = cart.products.reduce((sum, product) => sum + product.priceCents * product.quantity, 0);
  const priced = applyCoupon(visitCents, productsCents, coupon);
  // Stripe can't take less than 50 cents, so a code that covers nearly everything goes through Ruth.
  if (priced.payNow < 50) return back('coupon-covers-all');
  // One visit per order, so the visit's discount and deposit belong to its one booking.
  const bookings = cart.bookings.map((booking) => ({
    ...booking,
    totalCents: priced.visitTotal,
    depositCents: priced.deposit,
    discountCents: priced.visitOff,
  }));

  const client = await currentUserIfAvailable();

  let hold: Awaited<ReturnType<typeof holdOrder>>;
  try {
    hold = await holdOrder({
      bookings,
      products: cart.products,
      couponCode: priced.discount > 0 ? coupon!.code : null,
      productsDiscountCents: priced.productsOff,
      clientName: `${firstName} ${lastName}`,
      clientEmail: email,
      clientPhone: phone,
      notes: text('notes').slice(0, NOTES_LIMIT),
      userId: client?.id ?? null,
    });
  } catch {
    console.error('Could not hold an order.');
    return back('unavailable');
  }
  if ('taken' in hold) return back('taken');

  try {
    // Earlier unpaid attempts by this client can't be paid any more, so they can't double-book.
    await Promise.allSettled(hold.replacedSessions.map((session) => stripe().checkout.sessions.expire(session)));

    const line = (name: string, description: string | undefined, cents: number, quantity: number) => ({
      quantity,
      price_data: {
        currency: 'cad',
        unit_amount: cents,
        product_data: description ? { name, description } : { name },
      },
    });
    const session = await stripe().checkout.sessions.create({
      mode: 'payment',
      customer_email: email,
      expires_at: Math.floor(Date.now() / 1000) + PAYMENT_PAGE_MINUTES * 60,
      line_items: [
        ...bookings.map((booking) =>
          line(
            `Deposit: ${booking.styleLabel}`,
            [
              formatWhen(booking.start) + '.',
              booking.discountCents ? `Includes ${formatCents(booking.discountCents)} off with ${coupon!.code}.` : null,
              `${formatCents(booking.totalCents - booking.depositCents)} left to pay at your appointment.`,
            ]
              .filter(Boolean)
              .join(' '),
            booking.depositCents,
            1,
          ),
        ),
        // Stripe has no negative lines, so discounted products are charged as one line that lists them.
        ...(priced.productsOff > 0
          ? [
              line(
                'Products',
                `${cart.products.map((product) => `${product.quantity} × ${product.name}`).join(', ')}. ${describeDiscount(coupon!)} with ${coupon!.code}.`,
                priced.productsTotal,
                1,
              ),
            ]
          : cart.products.map((product) => line(product.name, undefined, product.priceCents, product.quantity))),
      ].filter((item) => item.price_data.unit_amount > 0),
      metadata: { order_id: hold.id },
      payment_intent_data: { description: `${site.name} order ${hold.id}`, metadata: { order_id: hold.id } },
      ...(bookings.length > 0
        ? {
            custom_text: {
              submit: { message: `Appointment deposits are non-refundable. Your times are held for ${PAYMENT_PAGE_MINUTES} minutes.` },
            },
          }
        : {}),
      integration_identifier: 'hairglam-deposit-qzmtrwkd',
      success_url: `${base}/cart/confirmed/?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/api/checkout/release/?id=${hold.id}`,
    });
    if (!session.url) throw new Error('Stripe returned a session with no URL.');
    await attachOrderSession(hold.id, session.id);
    return NextResponse.redirect(session.url, 303);
  } catch (error) {
    await releaseOrder(hold.id).catch(() => undefined);
    // Logs only the error type and request ID, which is enough to find it in Stripe's logs.
    const detail =
      error instanceof Stripe.errors.StripeError
        ? `${error.type} ${error.requestId ?? ''}`
        : error instanceof Error
          ? error.message
          : 'unknown error';
    console.error(`Could not start checkout for order ${hold.id}: ${detail}`);
    return back('checkout');
  }
}
