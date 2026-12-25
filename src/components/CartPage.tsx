'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { TermsCheckbox } from '@/components/auth/AuthForms';
import CouponBox, { type AppliedCoupon } from '@/components/CouponBox';
import { useCartUndo } from '@/components/CartUndo';
import PhoneInput from '@/components/PhoneInput';
import { QuantityControl } from '@/components/ProductList';
import StyleNote from '@/components/StyleNote';
import TimePicker, { type OpenDay } from '@/components/TimePicker';
import { CLAIM_KEY } from '@/components/ClaimOffer';
import WaitlistJoin from '@/components/WaitlistJoin';
import { findProduct } from '@/data/products';
import { addOnsForStyles, findBookable, formatCents, priceVisit } from '@/data/services';
import { removeStyle, setProductQuantity, setStart, toggleAddOn, useCart, useCartReady } from '@/lib/cart';
import { applyCoupon } from '@/lib/coupon-math';
import { field, fieldLabel } from '@/lib/forms';
import { limits } from '@/lib/profile';
import { formatTime, formatWhen } from '@/lib/schedule-time';
import { site } from '@/data/site';

type Prefill = { firstName: string; lastName: string; email: string; phone: string };

const row = 'flex justify-between gap-4';

export default function CartPage({
  prefill,
  message,
  startCode,
  shop,
  coupons,
}: {
  prefill: Prefill;
  message?: string;
  startCode?: string;
  shop: boolean;
  coupons: boolean;
}) {
  const cart = useCart();
  const undo = useCartUndo();
  const ready = useCartReady();
  const [days, setDays] = useState<OpenDay[] | null>(null);
  const [full, setFull] = useState<string[]>([]);
  // A waitlist time held for this client, from the link in their email.
  const [offer, setOffer] = useState<{ start: string; until: string } | null>(null);
  const [failed, setFailed] = useState(false);
  // Paying needs the Terms box ticked; checkout checks it again on the server.
  const [agreed, setAgreed] = useState(false);
  const [timeGone, setTimeGone] = useState(false);
  const [coupon, setCouponState] = useState<AppliedCoupon | null>(null);
  const setCoupon = useCallback((value: AppliedCoupon | null) => setCouponState(value), []);
  // Taken from the email box when they leave it, so a code for chosen clients can be checked against it.
  const [email, setEmail] = useState(prefill.email);

  useEffect(() => {
    let live = true;
    let claim = '';
    try {
      claim = window.localStorage.getItem(CLAIM_KEY) ?? '';
    } catch {
      // No storage, no claim.
    }
    fetch(`/api/availability/${claim ? `?claim=${encodeURIComponent(claim)}` : ''}`)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data: { days: OpenDay[]; full?: string[]; offer?: { start: string; until: string } | null }) => {
        if (!live) return;
        setDays(data.days);
        setFull(data.full ?? []);
        setOffer(data.offer ?? null);
        if (claim && !data.offer) {
          try {
            window.localStorage.removeItem(CLAIM_KEY);
          } catch {
            // Nothing to clear.
          }
        }
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, []);

  // A time saved in the cart may have been taken since it was chosen.
  useEffect(() => {
    if (!ready || !days || !cart.start) return;
    if (!days.some((day) => day.slots.includes(cart.start as string))) {
      setStart(null);
      setTimeGone(true);
    }
  }, [ready, days, cart.start]);

  if (!ready) return <p className="mt-6 text-soft">Loading your cart&hellip;</p>;

  const styles = cart.styles.flatMap((id) => {
    const service = findBookable(id);
    return service ? [{ id, service }] : [];
  });
  // With the shop turned off, products left in a cart from before aren't sold.
  const products = (shop ? cart.products : []).flatMap((item) => {
    const product = findProduct(item.id);
    return product ? [{ item, product }] : [];
  });

  if (styles.length === 0 && products.length === 0) {
    return (
      <>
        {message && (
          <p role="alert" className="glass glass-dim mt-5 px-5 py-4 font-medium text-alert">
            {message}
          </p>
        )}
        <div className="mt-6 grid gap-3 empty:hidden">
          {undo.messageAt('styles')}
          {undo.messageAt('products')}
        </div>
        <div className="glass glass-dim glass-pad mt-6">
          <p>Your cart is empty. Build your look{shop && <> or see what&rsquo;s in the shop</>}.</p>
          <p className="mt-5 flex flex-wrap gap-3">
            <Link className="btn" href="/appointments/">
              Build your look
            </Link>
            {shop && (
              <Link className="btn btn-outline" href="/shop/">
                Go to shop
              </Link>
            )}
          </p>
        </div>
      </>
    );
  }

  const services = styles.map(({ service }) => service);
  const extras = addOnsForStyles(services);
  const visit = priceVisit(services, cart.addOns);
  const productsTotal = products.reduce((sum, { item, product }) => sum + product.price * 100 * item.quantity, 0);
  const priced = applyCoupon(visit.total * 100, productsTotal, coupon);
  const balance = priced.visitTotal - priced.deposit;
  const payNow = priced.payNow;
  const needsTime = styles.length > 0 && !cart.start;

  return (
    <form className="mt-6 grid gap-4" action="/api/checkout/" method="post" data-scroll-top>
      <input
        type="hidden"
        name="cart"
        value={JSON.stringify({
          styles: styles.map(({ id }) => id),
          addOns: visit.addOns,
          start: cart.start,
          products: products.map(({ item }) => item),
        })}
      />
      <input type="hidden" name="coupon" value={coupon?.code ?? ''} />
      {message && (
        <p role="alert" className="glass glass-dim px-5 py-4 font-medium text-alert">
          {message}
        </p>
      )}

      {undo.messageAt('styles')}
      {styles.length > 0 && (
        <>
          <section className="glass glass-dim glass-pad" aria-labelledby="cart-styles">
            <h2 id="cart-styles" className="text-[1.25rem]">
              Your styles
            </h2>
            <ul className="mt-2 divide-y divide-ink/18">
              {styles.map(({ id, service }) => (
                <li key={id} className="py-4">
                  <div className={row}>
                    <p className="font-semibold first-letter:uppercase">{service.label}</p>
                    <p className="font-semibold">{formatCents(service.price * 100)}</p>
                  </div>
                  {service.note && <StyleNote note={service.note} className="mt-2 text-[0.875rem] leading-[1.4]" />}
                  <button className="mt-1 inline-flex min-h-11 cursor-pointer items-center underline" type="button" onClick={() => undo.remove(`Removed ${service.label}.`, () => removeStyle(id), 'styles')}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <p className="border-t border-ink/18 pt-1">
              <Link className="inline-flex min-h-11 items-center" href="/appointments/">
                Add another style
              </Link>
            </p>
          </section>

          {extras.length > 0 && (
            <fieldset className="glass glass-dim glass-pad">
              <legend className="sr-only">Add extras</legend>
              <p className="text-[1.25rem] font-semibold" aria-hidden="true">
                Add extras
              </p>
              <p className="text-[0.9375rem] text-soft">Optional.</p>
              <div className="mt-2 grid gap-1 sm:grid-cols-2">
                {extras.map((extra) => (
                  <label key={extra.name} className="choice">
                    <input type="checkbox" checked={visit.addOns.includes(extra.name)} onChange={() => toggleAddOn(extra.name)} />
                    <span>{extra.name}</span>
                    <span className="ml-auto text-soft">+${extra.price}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <section className="glass glass-dim glass-pad min-w-0" aria-labelledby="cart-time">
            <h2 id="cart-time" className="text-[1.25rem]">
              Choose a time
            </h2>
            {timeGone && !cart.start && (
              <p role="alert" className="mt-3 font-medium text-alert">
                The time you chose has been taken. Please choose another one.
              </p>
            )}
            {failed && (
              <p role="alert" className="mt-3 font-medium text-alert">
                We couldn&rsquo;t load open times. Please refresh the page and try again.
              </p>
            )}
            {!failed && !days && (
              <p role="status" className="mt-3 text-soft">
                Finding open times&hellip;
              </p>
            )}
            {offer && cart.start === offer.start && (
              <p className="mt-3 rounded-2xl border border-ink/12 px-4 py-3 text-[0.9375rem]">
                <b>{formatWhen(offer.start)}</b> is held for you until{' '}
                {formatTime(new Date(offer.until).toLocaleString('sv-SE', { timeZone: site.timeZone }).slice(0, 16).replace(' ', 'T'))}. Use the email you
                joined the waitlist with.
              </p>
            )}
            {days?.length === 0 && full.length === 0 && (
              <p className="mt-3">
                There are no open times right now. Message {site.owner} on <a href={site.instagram}>Instagram</a> to find a spot.
              </p>
            )}
            {days && (days.length > 0 || full.length > 0) && (
              <TimePicker
                days={days}
                value={cart.start}
                onChange={setStart}
                full={full}
                onFull={(day) => <WaitlistJoin day={day} styles={styles.map(({ id }) => id)} addOns={visit.addOns} />}
              />
            )}
          </section>
        </>
      )}

      {undo.messageAt('products')}
      {products.length > 0 && (
        <section className="glass glass-dim glass-pad" aria-labelledby="cart-products">
          <h2 id="cart-products" className="text-[1.25rem]">
            Products
          </h2>
          <ul className="mt-2 divide-y divide-ink/18">
            {products.map(({ item, product }) => (
              <li key={product.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
                <div>
                  <p className="font-semibold">{product.name}</p>
                  <p className="text-soft">{formatCents(product.price * 100 * item.quantity)}</p>
                </div>
                <div className="flex items-center gap-4">
                  <QuantityControl id={product.id} name={product.name} quantity={item.quantity} />
                  <button className="inline-flex min-h-11 cursor-pointer items-center underline" type="button" onClick={() => undo.remove(`Removed ${product.name}.`, () => setProductQuantity(product.id, 0), 'products')}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[0.9375rem] text-soft">Pick up at your appointment, or message {site.owner} to arrange a time.</p>
        </section>
      )}

      <p className="flex flex-wrap gap-x-5">
        {styles.length === 0 && (
          <Link className="inline-flex min-h-11 items-center" href="/appointments/">
            Build your look
          </Link>
        )}
        {shop && (
          <Link className="inline-flex min-h-11 items-center" href="/shop/">
            Keep shopping
          </Link>
        )}
      </p>

      <section className="glass glass-dim glass-pad" aria-labelledby="cart-details">
        <h2 id="cart-details" className="text-[1.25rem]">
          Your details
        </h2>
        <div className="mt-4 grid gap-4 xs:grid-cols-2">
          <label className={fieldLabel}>
            First name
            <input className={field} name="firstName" autoComplete="given-name" maxLength={limits.name} defaultValue={prefill.firstName} placeholder="Tasha" required />
          </label>
          <label className={fieldLabel}>
            Last name
            <input className={field} name="lastName" autoComplete="family-name" maxLength={limits.name} defaultValue={prefill.lastName} placeholder="Brown" required />
          </label>
          <label className={fieldLabel}>
            Email
            <input
              className={field}
              type="email"
              name="email"
              autoComplete="email"
              maxLength={255}
              defaultValue={prefill.email}
              placeholder="you@example.com"
              onBlur={(event) => setEmail(event.target.value.trim())}
              required
            />
          </label>
          <div className={fieldLabel}>
            <span>Phone</span>
            <PhoneInput defaultValue={prefill.phone} required />
          </div>
          <label className={`${fieldLabel} xs:col-span-2`}>
            Anything {site.owner} should know? (optional)
            <textarea className={field} name="notes" rows={3} maxLength={1000} placeholder="Allergies, or a photo you’ll send on Instagram" />
          </label>
        </div>
      </section>

      <section className="glass glass-dim glass-pad" aria-label="Your total">
        {coupons && (
          <div className="mb-5">
            <CouponBox applied={coupon} onChange={setCoupon} email={email} startCode={startCode} />
          </div>
        )}
        <dl className="grid gap-2">
          {cart.start && styles.length > 0 && (
            <div className="border-b border-ink/18 pb-3 font-semibold">
              <dt className="sr-only">Your visit</dt>
              <dd>{formatWhen(cart.start)}</dd>
            </div>
          )}
          {styles.length > 0 && (
            <>
              <div className={row}>
                <dt>Visit total</dt>
                <dd>{formatCents(visit.total * 100)} CAD</dd>
              </div>
            </>
          )}
          {productsTotal > 0 && (
            <div className={row}>
              <dt>Products</dt>
              <dd>{formatCents(productsTotal)} CAD</dd>
            </div>
          )}
          {coupon && priced.discount > 0 && (
            <div className={row}>
              <dt>Discount ({coupon.code})</dt>
              <dd className="whitespace-nowrap">&minus;{formatCents(priced.discount)} CAD</dd>
            </div>
          )}
          {styles.length > 0 && (
            <div className={row}>
              <dt>{site.depositPercent}% deposit{coupon && priced.visitOff > 0 ? ' of your new visit total' : ''}</dt>
              <dd className="whitespace-nowrap">{formatCents(priced.deposit)} CAD</dd>
            </div>
          )}
          <div className={`${row} border-t border-ink/18 pt-2 font-semibold`}>
            <dt className="font-semibold">Pay today</dt>
            <dd>{formatCents(payNow)} CAD</dd>
          </div>
          {balance > 0 && (
            <div className={row}>
              <dt>Left to pay at your appointment</dt>
              <dd className="whitespace-nowrap">{formatCents(balance)} CAD</dd>
            </div>
          )}
        </dl>
        {!needsTime && (
          <div className="mt-5">
            <TermsCheckbox checked={agreed} onChange={setAgreed} />
          </div>
        )}
        <button className="btn mt-4 w-full disabled:cursor-not-allowed" type="submit" disabled={needsTime || !agreed}>
          {needsTime ? 'Choose a time' : `Pay ${formatCents(payNow)}`}
        </button>
        <p className="mt-3 text-center text-[0.875rem] text-soft">
          {styles.length > 0 && 'The deposit is non-refundable. Your time is held while you pay. '}
          You&rsquo;ll pay on Stripe&rsquo;s secure page.
        </p>
      </section>
    </form>
  );
}
