import { hasFeature } from '@/lib/platform';
import CartLink from '@/components/CartLink';
import Logo from '@/components/Logo';
import Link from 'next/link';
import Dismissible from '@/components/Dismissible';
import TopMenu from '@/components/TopMenu';
import ThemeSwitch from '@/components/ThemeSwitch';
import type { ReactNode } from 'react';
import BookAgain from '@/components/BookAgain';
import AppointmentLocation from '@/components/AppointmentLocation';
import Photo from '@/components/Photo';
import { ChangePassword, TwoStepLogin } from '@/components/admin/SecurityForms';
import { CLIENT_LINKS, ClientTabBar, ICONS, type ClientView, tabFor, viewHref } from '@/components/client-links';
import { sendClientMessage, markClientMessagesRead, leaveClientWaitlist, undoLeaveWaitlist } from './client-actions';
import Notice from '@/components/Notice';
import { canUndo } from '@/lib/undo';
import { clientWaitlist, PARTS } from '@/lib/waitlist';
import { clientOffers, clientPayments, clientThreads } from '@/lib/client-account';
import { describeDiscount } from '@/lib/coupon-math';
import { findBookable, bookableList, addOnsForStyles, formatCents } from '@/data/services';
import { photos } from '@/data/photos';
import { loadPrices } from '@/lib/prices';
import { redirect } from 'next/navigation';
import { signOut } from '@/app/account/actions';
import { privateMeta } from '@/components/auth/AuthPage';
import ProfileForm from '@/components/auth/ProfileForm';
import BookingDetails from '@/components/BookingDetails';
import { site } from '@/data/site';
import { type Booking, getClientBookings, getClientOrders } from '@/lib/schedule';
import { formatDay, formatTime, formatWhen, rescheduleBlock, timesLabel } from '@/lib/schedule-time';
import { daysLabel, rulesOf, type Settings } from '@/lib/settings';
import { getSettings } from '@/lib/settings';
import { isTeam, requireUser } from '@/lib/session';
import { balanceDue } from '@/lib/balance';

export const metadata = privateMeta('Your account');

const card = 'glass glass-dim glass-pad min-w-0';

const shortDate = (local: string) =>
  new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${local}:00Z`));

const dateOnly = (date: Date) => date.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: site.timeZone });

const balanceOf = balanceDue;

// A photo of the same kind of style, from Ruth's own gallery shots.
function photoFor(label: string) {
  const l = label.toLowerCase();
  if (/cornrow|stitch|men/.test(l)) return photos.man;
  if (/bead/.test(l)) return photos.beaded;
  if (/box/.test(l)) return photos.boxBraids;
  if (/twist|loc/.test(l)) return photos.twistUpdo;
  if (/fulani|swirl/.test(l)) return photos.swirlBraids;
  if (/updo|bun|ponytail/.test(l)) return photos.updo;
  return photos.longBraids;
}

function ChangeLink({ booking, settings }: { booking: Booking; settings: Settings }) {
  const block = rescheduleBlock(booking, rulesOf(settings));
  if (!block && booking.requestedStart) {
    return (
      <div className="grid justify-items-start gap-1">
        <p className="text-[0.9375rem]">
          You asked to move to <b>{formatWhen(booking.requestedStart)}</b>. Waiting for {site.owner} to confirm.
        </p>
        <Link className="inline-flex min-h-11 items-center" href={`/booking/${booking.id}/`}>
          See or withdraw your request
        </Link>
      </div>
    );
  }
  if (!block) {
    return (
      <Link className="btn btn-outline" href={`/booking/${booking.id}/`}>
        Ask to reschedule
      </Link>
    );
  }
  return (
    <p className="text-[0.9375rem] text-soft">
      {block === 'too-late'
        ? `Less than ${daysLabel(settings.rescheduleCutoffDays)} away. To change it, message ${site.owner}.`
        : block === 'used-up' && settings.maxReschedules > 0
          ? `Already moved ${timesLabel(settings.maxReschedules)}. To change it again, message ${site.owner}.`
          : `To change this booking, message ${site.owner}.`}
    </p>
  );
}

// Book again puts the same styles and extras back in the cart, if Ruth still offers them.
function Again({ booking }: { booking: Booking }) {
  const labels = booking.styleLabel.split(' + ');
  const ids = labels.map((label) => bookableList().find((s) => s.label === label && findBookable(s.id))?.id);
  if (ids.some((id) => !id)) return (
      <Link className="whitespace-nowrap" href="/appointments/">
        Choose a new look
      </Link>
    );
  const services = ids.map((id) => findBookable(id!)!);
  const extras = addOnsForStyles(services)
    .filter((e) => booking.addOns.includes(e.name))
    .map((e) => e.name);
  return <BookAgain ids={ids as string[]} extras={extras} />;
}

function Badge({ count }: { count: number }) {
  return (
    <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-alert px-1.5 text-[0.75rem] leading-5 font-medium text-[var(--btn-ink)]">
      <span className="sr-only">, unread: </span>
      {count > 99 ? '99+' : count}
    </span>
  );
}

function CardHead({ id, title, href, link }: { id?: string; title: string; href?: string; link?: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 id={id} className="admin-h2">{title}</h2>
      {href && (
        <Link className="shrink-0 text-[0.9375rem]" href={href}>
          {link}
        </Link>
      )}
    </div>
  );
}

function NextAppointment({ booking, settings }: { booking?: Booking; settings: Settings }) {
  if (!booking) {
    return (
      <section className={card} aria-labelledby="next-visit">
        <CardHead id="next-visit" title="Your next appointment" />
        <p>Nothing booked yet.</p>
        <Link className="btn mt-4" href="/appointments/">
          Book an appointment
        </Link>
      </section>
    );
  }
  const status = booking.requestedStart ? 'Reschedule requested' : booking.status === 'held' ? 'Waiting for payment' : 'Confirmed';
  return (
    <section className={card} aria-labelledby="next-visit">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="next-visit" className="admin-h2">
          Your next appointment
        </h2>
        <span className="pill">{status}</span>
      </div>
      <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-5">
        <Photo
          className="aspect-[4/5] h-auto w-full rounded-xl object-cover"
          photo={photoFor(booking.styleLabel)}
          sizes="(min-width: 40rem) 9rem, 5.5rem"
        />
        <div className="min-w-0">
          <p className="text-[1.25rem] font-medium">{booking.styleLabel}</p>
          {booking.addOns.length > 0 && <p className="text-soft">With {booking.addOns.join(', ')}</p>}
          <p className="mt-4 font-medium">{formatDay(booking.start)}</p>
          <p>{formatTime(booking.start)}</p>
          <AppointmentLocation address={settings.appointmentAddress} homeService={booking.addOns.includes('Home Service')} />
        </div>
      </div>
      <dl className="money-row mt-5">
        <div>
          <dt>Total</dt>
          <dd>{formatCents(booking.totalCents)}</dd>
        </div>
        <div>
          <dt>Deposit paid</dt>
          <dd>{formatCents(booking.depositCents)}</dd>
        </div>
        <div>
          <dt>Balance</dt>
          <dd>{formatCents(balanceOf(booking))}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[0.8125rem] text-soft">
        Canadian dollars{booking.couponCode ? `, with ${booking.couponCode} taking off ${formatCents(booking.discountCents)}` : ''}. Balance due at your appointment.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link className="btn" href={`/booking/${booking.id}/`}>
          View booking
        </Link>
        <Link className="btn btn-outline" href={`/booking/${booking.id}/style/`}>
          Change style
        </Link>
        <ChangeLink booking={booking} settings={settings} />
      </div>
      <p className="mt-4 text-[0.9375rem] text-soft">
        Need to cancel? <Link href="/account/?view=messages">Message {site.owner}</Link>. Deposits hold your time and aren’t refunded.
      </p>
    </section>
  );
}

function RecentTable({ past, limit }: { past: Booking[]; limit?: number }) {
  const rows = limit ? past.slice(0, limit) : past;
  const statusOf = (booking: Booking) => (booking.outcome === 'no-show' ? 'Missed' : booking.status === 'cancelled' ? 'Cancelled' : 'Completed');
  return (
    <>
    {/* Phones get a list, since a five-column table would need sideways scrolling. */}
    <ul className="divide-y divide-ink/12 sm:hidden">
      {rows.map((booking) => (
        <li key={booking.id} className="grid gap-2 py-4 first:pt-0">
          <div className="flex items-start justify-between gap-3">
            <Link className="min-w-0 font-medium" href={`/booking/${booking.id}/`}>
              {booking.styleLabel}
            </Link>
            <span className="shrink-0 tabular-nums">{formatCents(booking.totalCents)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-[0.9375rem] text-soft">
              {shortDate(booking.start)}
              <span className="pill text-ink">{statusOf(booking)}</span>
            </span>
            <Again booking={booking} />
          </div>
        </li>
      ))}
    </ul>
    <div className="relative overflow-x-auto no-scrollbar max-sm:hidden">
      <table className="data-table min-w-[34rem]">
        <thead>
          <tr>
            <th scope="col">Service</th>
            <th scope="col">Date</th>
            <th scope="col">Status</th>
            <th scope="col" className="text-right">
              Amount
            </th>
            <th scope="col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((booking) => (
            <tr key={booking.id}>
              <td className="max-w-[14rem]">
                <Link href={`/booking/${booking.id}/`}>{booking.styleLabel}</Link>
              </td>
              <td className="whitespace-nowrap">{shortDate(booking.start)}</td>
              <td>
                <span className="pill">{statusOf(booking)}</span>
              </td>
              <td className="text-right whitespace-nowrap">{formatCents(booking.totalCents)}</td>
              <td className="text-right whitespace-nowrap">
                <Again booking={booking} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

export default async function Account({ searchParams }: { searchParams: Promise<{ view?: string; sent?: string; error?: string; waitlist?: string; undo?: string }> }) {
  const user = await requireUser();
  // Ruth and her team work in the admin, not a client account.
  if (isTeam(user.role)) redirect('/admin/');
  const params = await searchParams;
  const coupons = await hasFeature('coupons');
  const clientLinks = CLIENT_LINKS.filter((link) => coupons || link.view !== 'offers');
  const views: ClientView[] = ['overview', 'appointments', 'payments', ...(coupons ? (['offers'] as const) : []), 'messages', 'profile', 'settings', 'account'];
  // Old links to the Bookings page open Home, which now holds everything it had.
  const asked = params.view === 'appointments' ? 'overview' : params.view;
  const view: ClientView = views.includes(asked as ClientView) ? (asked as ClientView) : 'overview';
  await loadPrices();
  const email = user.email.toLowerCase();
  const [offers, payments, threads, { upcoming, past }, orders, settings] = await Promise.all([
    clientOffers(email),
    clientPayments(user.id, email),
    clientThreads(email),
    getClientBookings(user.id, user.email),
    getClientOrders(user.id, user.email),
    getSettings(),
  ]);
  const waitlist = await clientWaitlist(user.id, email).catch(() => []);
  const waitlistNotice = {
    left: { text: 'You’ve left the waitlist.' },
    rejoined: { text: 'You’re back on the waitlist.' },
    expired: { text: 'That can’t be undone any more.', bad: true },
    missing: { text: 'That waitlist wasn’t found.', bad: true },
  }[params.waitlist ?? ''];
  const waitlistUndo =
    params.waitlist === 'left' && typeof params.undo === 'string' && (await canUndo(params.undo, `client:${user.id}`)) ? params.undo : null;

  const waitlistCard = waitlist.length > 0 && (
    <section className={card} aria-labelledby="waitlist-card">
      <CardHead id="waitlist-card" title="Your waitlist" />
      <ul className="divide-y divide-ink/12">
        {waitlist.map((entry) => (
          <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="font-medium">{formatDay(`${entry.day}T00:00`)}</p>
              <p className="text-[0.9375rem] text-soft">
                {entry.status === 'offered' && entry.offeredStart && entry.offerToken ? (
                  <>
                    {formatTime(entry.offeredStart)} is held for you.{' '}
                    <Link href={`/waitlist/${entry.offerToken}/`}>Book it</Link>
                  </>
                ) : (
                  `${PARTS[entry.part]} · ${entry.styleLabel}`
                )}
              </p>
            </div>
            <form action={leaveClientWaitlist.bind(null, entry.id)}>
              <button className="btn btn-outline btn-sm" type="submit">
                Leave
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
  const unread = threads.reduce((n, t) => n + t.replies.filter((r) => r.unread).length, 0);
  const [next, ...later] = upcoming;
  const latestReply = threads
    .flatMap((t) => t.replies)
    .sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime())[0];
  const initials = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase() || user.email[0].toUpperCase();

  // Home shows an offer and Ruth's reply only when there's something to act on. Everything else about
  // offers, messages and the profile lives in its own tab, so Home doesn't repeat it.
  const offersCard = offers[0] && (
    <section className={`${card} home-strip`} aria-label="Offer">
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{describeDiscount(offers[0])}</span>
        <span className="block text-[0.8125rem] text-soft">
          <span className="code-chip">{offers[0].code}</span>
          {offers[0].endsOn ? ` · ends ${dateOnly(new Date(`${offers[0].endsOn}T12:00:00Z`))}` : ''}
          {offers.length > 1 && (
            <>
              {' · '}
              <Link href={viewHref('offers')}>{offers.length - 1} more</Link>
            </>
          )}
        </span>
      </span>
      <Link className="btn btn-sm" href={`/cart/?code=${encodeURIComponent(offers[0].code)}`}>
        Use
      </Link>
    </section>
  );

  const messagesCard = unread > 0 && latestReply && (
    <Link className={`${card} home-strip text-ink no-underline`} href={viewHref('messages')}>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{unread === 1 ? `New reply from ${site.owner}` : `${unread} new replies from ${site.owner}`}</span>
        <span className="block truncate text-[0.875rem] text-soft">{latestReply.body}</span>
      </span>
      <span className="status-pill" data-status="confirmed">
        New
      </span>
    </Link>
  );

  const profileCard = (
    <section className={card} aria-labelledby="profile-card">
      <CardHead id="profile-card" title="Your profile" href={viewHref('profile')} link="Edit profile" />
      <div className="flex items-center gap-4">
        <span className="avatar size-12 text-[1.0625rem]" aria-hidden="true">
          {initials}
        </span>
        <div className="min-w-0">
          <p className="font-medium">{user.name}</p>
          <p className="text-[0.9375rem] text-soft [overflow-wrap:anywhere]">{user.email}</p>
          {user.phone && <p className="text-[0.9375rem] text-soft">{user.phone}</p>}
        </div>
      </div>
    </section>
  );

  const upcomingList = later.length > 0 && (
    <section className={card} aria-labelledby="later-visits">
      <CardHead id="later-visits" title="Also coming up" />
      <ul className="divide-y divide-ink/12">
        {later.map((booking) => (
          <li key={booking.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0">
            <div className="min-w-0">
              <p className="font-medium">
                {formatDay(booking.start)} at {formatTime(booking.start)}
              </p>
              <p>{booking.styleLabel}</p>
              <p className="text-[0.9375rem] text-soft">{balanceOf(booking) === 0 ? 'Paid in full' : `${formatCents(balanceOf(booking))} CAD to pay`}</p>
              <Link className="inline-flex min-h-11 items-center" href={`/booking/${booking.id}/`}>
                View booking
              </Link>
            </div>
            <ChangeLink booking={booking} settings={settings} />
          </li>
        ))}
      </ul>
    </section>
  );

  const titles: Record<ClientView, string> = {
    overview: `Hi, ${user.firstName || 'there'}`,
    appointments: 'My appointments',
    payments: 'Payments and receipts',
    offers: 'My offers',
    messages: `Messages with ${site.owner}`,
    profile: 'My profile',
    settings: 'Account settings',
    account: 'Account',
  };
  const subline =
    view === 'overview'
      ? next
        ? `Your next appointment is ${formatWhen(next.start)}.`
        : 'Nothing booked yet.'
      : null;

  return (
    <div className="admin-shell" data-client>
      <nav className="admin-sidebar" aria-label="Your account">
        <Link className="mb-6 flex items-center px-3 no-underline" href="/">
          <Logo />
        </Link>
        <ul className="grid gap-1">
          <li>
            <Link className="admin-link" href="/">
              {ICONS.home}
              Home
            </Link>
          </li>
          <li>
            <Link className="admin-link" href="/cart/">
              {ICONS.cart}
              Cart
            </Link>
          </li>
          {clientLinks.map((link) => (
            <li key={link.view}>
              <Link className="admin-link" href={viewHref(link.view)} aria-current={view === link.view ? 'page' : undefined}>
                {link.icon}
                {link.label}
                {link.view === 'messages' && unread > 0 && <Badge count={unread} />}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-auto grid gap-1 border-t border-ink/18 pt-4">
          <ThemeSwitch />
          <form action={signOut}>
            <button className="admin-link w-full cursor-pointer text-left" type="submit">
              {ICONS.out}
              Log out
            </button>
          </form>
        </div>
      </nav>

      <ClientTabBar active={tabFor(view)} unread={unread} offers={coupons} />

      <div className="admin-main [overflow-wrap:anywhere]">
        <div className="mx-auto max-w-[72rem]">
          {/* On phones the sidebar is gone: the menu icon opens every page, and the bell goes to messages. */}
          <div className="client-top min-[60rem]:hidden">
            <Link className="flex items-center no-underline" href="/">
              <Logo />
            </Link>
            <div className="flex items-center">
              <CartLink />
              <Link className="relative grid size-11 place-items-center rounded-full" href={viewHref('messages')} aria-label={`Messages${unread ? `, ${unread} unread` : ''}`}>
                {ICONS.bell}
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5">
                    <Badge count={unread} />
                  </span>
                )}
              </Link>
              <TopMenu
                label="Your account pages"
                items={[
                  { href: '/', label: 'Home', icon: ICONS.home },
                  { href: '/cart/', label: 'Cart', icon: ICONS.cart },
                  ...clientLinks.map((link) => ({
                    href: viewHref(link.view),
                    label: link.label,
                    icon: link.icon,
                    current: view === link.view,
                    badge: link.view === 'messages' ? unread : undefined,
                  })),
                ]}
                footer={
                  <>
                    <ThemeSwitch />
                    <form action={signOut}>
                      <button className="admin-link w-full cursor-pointer text-left" type="submit">
                        {ICONS.out}
                        Log out
                      </button>
                    </form>
                  </>
                }
              />
            </div>
          </div>

          {view !== 'overview' && (
            <Link
              className="back-link mb-3"
              href={view === 'profile' || view === 'settings' ? viewHref('account') : '/account/'}
            >
              Back
            </Link>
          )}

          <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              {view === 'overview' && (
                <span className="avatar size-14 text-[1.25rem]" aria-hidden="true">
                  {initials}
                </span>
              )}
              <div className="min-w-0">
                <h1 className="admin-title">{titles[view]}</h1>
                {subline && <p className="mt-1 text-soft">{subline}</p>}
              </div>
            </div>
            {view === 'overview' && (
              <Link className="btn max-sm:w-full" href="/appointments/">
                {ICONS.plus}
                Book appointment
              </Link>
            )}
          </header>

          {view === 'overview' && (
            // One column: what's next, then anything new to act on, then the rest of the visits.
            <div className="grid max-w-[52rem] grid-cols-[minmax(0,1fr)] gap-4">
              {waitlistNotice && (
                <Notice text={waitlistNotice.text} bad={'bad' in waitlistNotice} undo={waitlistUndo ? undoLeaveWaitlist.bind(null, waitlistUndo) : undefined} />
              )}
              <NextAppointment booking={next} settings={settings} />
              {messagesCard}
              {offersCard}
              {upcomingList}
              {waitlistCard}
              {past.length > 0 && (
                <section className={card} aria-labelledby="recent">
                  <CardHead id="recent" title="Past appointments" />
                  <RecentTable past={past} />
                </section>
              )}
              {orders.length > 0 && (
                <section className={card} aria-labelledby="your-orders">
                  <CardHead id="your-orders" title="Your products" />
                  <ul className="divide-y divide-ink/12">
                    {orders.map((order) => (
                      <li key={order.id} className="py-3 first:pt-0">
                        <p className="flex flex-wrap justify-between gap-x-6">
                          <span className="font-medium">{shortDate(order.createdAt)}</span>
                          <span>{formatCents(order.productsCents)} CAD</span>
                        </p>
                        <p className="text-soft">{order.products.map((product) => `${product.quantity} × ${product.name}`).join(', ')}</p>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-[0.9375rem] text-soft">Pick up at your appointment, or message {site.owner} to arrange a time.</p>
                </section>
              )}
            </div>
          )}

          {view === 'payments' && (
            <section className={card}>
              <p className="text-soft">In Canadian dollars.</p>
              {payments.length === 0 ? (
                <p className="mt-4">No payments yet.</p>
              ) : (
                <div className="relative mt-4 overflow-x-auto no-scrollbar">
                  <table className="data-table min-w-[30rem]">
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">For</th>
                        <th scope="col">Paid by</th>
                        <th scope="col" className="text-right">
                          Amount
                        </th>
                        <th scope="col">
                          <span className="sr-only">Receipt</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td className="whitespace-nowrap">{p.date}</td>
                          <td>{p.label}</td>
                          <td className="capitalize">{p.method}</td>
                          <td className="text-right whitespace-nowrap">{formatCents(p.cents)}</td>
                          <td className="text-right">
                            <Link className="whitespace-nowrap" href={`/account/receipts/${p.id}/`}>
                              Receipt
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {view === 'offers' && (
            <section className={card}>
              {offers.length === 0 ? (
                <p>No offers right now.</p>
              ) : (
                <ul className="divide-y divide-ink/12">
                  {offers.map((offer) => (
                    <li className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0" key={offer.id}>
                      <div>
                        <p className="text-[1.125rem] font-medium">{describeDiscount(offer)}</p>
                        <p className="mt-2 flex flex-wrap items-center gap-3 text-[0.9375rem] text-soft">
                          <span className="code-chip text-ink">{offer.code}</span>
                          {offer.endsOn ? `Ends ${offer.endsOn}` : 'No end date'}
                        </p>
                      </div>
                      <Link className="btn btn-outline" href={`/cart/?code=${encodeURIComponent(offer.code)}`}>
                        Use offer
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {view === 'messages' && (
            <section className={card}>
              {params.sent && (
                <Dismissible key={Date.now()} className="mt-2">
                  <p className="py-2.5">Message sent to {site.owner}.</p>
                </Dismissible>
              )}
              {params.error && (
                <p role="alert" className="mt-3 text-alert">
                  {params.error === 'unavailable' ? 'Your message couldn’t be saved. Try again.' : 'Write a message of up to 3,000 characters.'}
                </p>
              )}
              <form className="mt-5 grid gap-3" action={sendClientMessage}>
                <label className="grid gap-2">
                  Your message
                  <textarea
                    className="rounded-xl border border-ink/30 bg-field p-3"
                    name="message"
                    maxLength={3000}
                    rows={4}
                    placeholder="Can I add beads to my booking?"
                    required
                  />
                </label>
                <div className="flex flex-wrap gap-3">
                  <button className="btn">Send message</button>
                  {unread > 0 && (
                    <button className="btn btn-outline" formAction={markClientMessagesRead} formNoValidate>
                      Mark read
                    </button>
                  )}
                </div>
              </form>
              {threads.length > 0 && (
                <ul className="mt-6 divide-y divide-ink/12">
                  {threads.map((thread) => (
                    <li className="py-5" key={thread.id}>
                      <p className="text-[0.8125rem] text-soft">You, {dateOnly(thread.createdAt)}</p>
                      <p className="mt-1 whitespace-pre-wrap">{thread.body}</p>
                      {thread.replies.map((reply) => (
                        <div className="mt-4 rounded-xl bg-ink/5 p-4" key={reply.id}>
                          <p className="text-[0.8125rem] text-soft">
                            <span className="font-medium text-ink">{site.owner}</span>, {dateOnly(reply.sentAt)}
                            {reply.unread ? ', unread' : ''}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap">{reply.body}</p>
                        </div>
                      ))}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-5 text-[0.9375rem] text-soft">
                You can also reach {site.owner} on <a href={site.instagram}>Instagram</a>.
              </p>
            </section>
          )}

          {view === 'profile' && (
            <section className={card} aria-label="Your details">
              <ProfileForm profile={user} />
            </section>
          )}

          {view === 'settings' && (
            <section className={card}>
              <ChangePassword />
              <div className="mt-6 border-t border-ink/18 pt-5">
                <TwoStepLogin enabled={Boolean(user.twoFactorEnabled)} />
              </div>
            </section>
          )}

          {view === 'account' && (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
              {profileCard}
              <section className={card} aria-labelledby="settings-title">
                <h2 id="settings-title" className="mb-4 admin-h2">
                  Account settings
                </h2>
                <ChangePassword />
                <div className="mt-6 border-t border-ink/18 pt-5">
                  <TwoStepLogin enabled={Boolean(user.twoFactorEnabled)} />
                </div>
              </section>
              <div className="grid gap-1">
                <ThemeSwitch />
                <form action={signOut}>
                  <button className="admin-link w-full cursor-pointer text-left" type="submit">
                    {ICONS.out}
                    Log out
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
