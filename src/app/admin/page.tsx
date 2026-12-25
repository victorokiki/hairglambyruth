import { hasFeature } from '@/lib/platform';
import { CalendarDays, Check, ChevronRight, ChevronUp, Coins, CreditCard, Ellipsis, Mail, Package, Phone, Plus, TicketPercent } from 'lucide-react';
import { Icon } from '@/components/icons';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { requireTeam } from '@/lib/session';
import { markPickedUp, undoPickup } from '@/app/admin/pickup-actions';
import { paymentText } from '@/components/admin/BookingRow';
import { type Month, WeekChart, YearChart } from '@/components/admin/DashboardCharts';
import { lastTwelveMonths } from '@/lib/reports';
import { privateMeta } from '@/components/auth/AuthPage';
import Notice from '@/components/Notice';
import { formatAmount } from '@/data/services';
import { getBookingsBetween, getDashboard, getProductsToCollect } from '@/lib/admin';
import { getBannerOffer } from '@/lib/coupons';
import { unreadCount } from '@/lib/messages';
import { addDays, formatDay, formatTime, nowAtSalon, weekdayOf } from '@/lib/schedule-time';
import { canUndo } from '@/lib/undo';
import { adminWaitlist } from '@/lib/waitlist';

export const metadata = privateMeta('Dashboard');

const ICON = {
  calendar: <Icon icon={CalendarDays} size="content" />,
  coins: <Icon icon={Coins} size="content" />,
  card: <Icon icon={CreditCard} size="content" />,
  mail: <Icon icon={Mail} size="content" />,
  box: <Icon icon={Package} size="content" />,
  tag: <Icon icon={TicketPercent} size="content" />,
  phone: <Icon icon={Phone} size="content" />,
  more: <Icon icon={Ellipsis} size="content" />,
  plus: <Icon icon={Plus} size="button" />,
  tick: <Icon icon={Check} size="button" />,
  chevron: <Icon icon={ChevronRight} size="button" />,
  chevronUp: <Icon icon={ChevronUp} size="button" />,
};

const messages: Record<string, { text: string; bad?: boolean }> = {
  'picked-up': { text: 'Marked as picked up.' },
  undone: { text: 'Undone.' },
  'undo-expired': { text: 'That can’t be undone any more. Undo works once, within an hour.', bad: true },
};

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ message?: string; undo?: string }> }) {
  const { message, undo } = await searchParams;
  const owner = (await requireTeam()).role === 'admin';
  const coupons = await hasFeature('coupons');
  const day = nowAtSalon().slice(0, 10);
  const [stats, todays, pickups, offer, unread, waitlist] = await Promise.all([
    getDashboard(),
    getBookingsBetween(day, addDays(day, 1)),
    getProductsToCollect(),
    getBannerOffer().catch(() => null),
    unreadCount().catch(() => 0),
    adminWaitlist().catch(() => []),
  ]);
  // People waiting for a day that has an open time again, when it wasn't offered automatically.
  const canOffer = waitlist.filter((entry) => entry.status === 'waiting' && entry.openTimes.length > 0).length;
  // The last 12 months, and this week by day. Money is Ruth's alone, so it never reaches her team's pages.
  const monday = addDays(day, -((weekdayOf(day) + 6) % 7));
  const [history, week] = await Promise.all([
    lastTwelveMonths(),
    getBookingsBetween(monday, addDays(monday, 7)),
  ]);
  const months: Month[] = history.map((item) => ({ month: item.month, cents: owner ? item.collectedCents : 0, count: item.appointments }));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((date) => ({
    key: date,
    label: new Intl.DateTimeFormat('en-CA', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)),
    full: formatDay(`${date}T00:00`),
    value: week.filter((booking) => booking.start.startsWith(date)).length,
  }));
  const lanes = [
    { label: 'Today', empty: 'No bookings today', items: todays },
    { label: 'Later this week', empty: 'Nothing booked', items: week.filter((b) => b.start.slice(0, 10) > day) },
    { label: 'To mark', empty: 'All marked', items: week.filter((b) => b.start.slice(0, 10) < day && !b.outcome) },
    { label: 'Done this week', empty: 'None yet', items: week.filter((b) => b.start.slice(0, 10) < day && b.outcome) },
  ];
  const trend = (values: number[], now = values.length - 1) => {
    const peak = Math.max(...values, 1);
    return (
      <span className="x-mini" aria-hidden>
        {values.map((value, i) => (
          <i key={i} data-now={i === now || undefined} style={{ height: `${(value / peak) * 100}%` }} />
        ))}
      </span>
    );
  };
  const notice = message ? messages[message] : undefined;
  const undoable = undo && (await canUndo(undo, 'admin')) ? undo : null;

  // What's waiting on Ruth, each with the one action that deals with it.
  const needs = [
    unread > 0 && { href: '/admin/messages/?show=unread', text: `${unread} new ${unread === 1 ? 'message' : 'messages'}`, action: 'View', icon: ICON.mail },
    stats.requests > 0 && {
      href: '/admin/schedule/#requests',
      text: `${stats.requests} reschedule ${stats.requests === 1 ? 'request' : 'requests'} to answer`,
      action: 'Answer',
      icon: ICON.calendar,
    },
    stats.unmarked > 0 && {
      href: '/admin/schedule/?view=unmarked',
      text: `${stats.unmarked} past ${stats.unmarked === 1 ? 'appointment' : 'appointments'} to mark completed or no-show`,
      action: 'Update',
      icon: ICON.calendar,
    },
    canOffer > 0 && {
      href: '/admin/waitlist/',
      text: `${canOffer} on the waitlist can be offered a time`,
      action: 'Offer',
      icon: ICON.calendar,
    },
    stats.pickups > 0 && {
      href: '#pickups',
      text: `${stats.pickups} product ${stats.pickups === 1 ? 'order' : 'orders'} waiting to be picked up`,
      action: 'View',
      icon: ICON.box,
    },
  ].filter(Boolean) as { href: string; text: string; action: string; icon: ReactNode }[];

  return (
    <div className="grid max-w-[92rem] grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="admin-title">Overview</h1>
          <Link className="btn shrink-0 gap-2 min-[60rem]:hidden" href="/admin/schedule/new/">
            {ICON.plus}
            New booking
          </Link>
        </div>
        <p className="text-soft">{formatDay(`${day}T00:00`)}</p>
      </div>

      {notice && <Notice text={notice.text} bad={notice.bad} undo={undoable ? undoPickup.bind(null, undoable) : undefined} />}

      <div className={`n-grid grid-cols-2! ${owner ? 'md:grid-cols-4!' : ''}`}>
        <Link className="glass n-stat" href={`/admin/schedule/?day=${day}`}>
          <span>{ICON.calendar} Today</span>
          <b>{stats.today}</b>
          <small>{stats.week} this week</small>
          {trend(days.map((item) => item.value), days.findIndex((item) => item.key === day))}
        </Link>
        <Link className="glass n-stat" href="/admin/reports/">
          <span>{ICON.calendar} Appointments</span>
          <b>{months[11].count}</b>
          <small>this month</small>
          {trend(months.map((item) => item.count))}
        </Link>
        {owner && (
          <Link className="glass n-stat" href="/admin/payments/">
            <span>{ICON.coins} Collected</span>
            <b>{formatAmount(stats.collected)}</b>
            <small>this month</small>
            {trend(months.map((item) => item.cents))}
          </Link>
        )}
        {owner && (
          <Link className="glass n-stat" href="/admin/payments/">
            <span>{ICON.card} To collect</span>
            <b>{formatAmount(stats.balancesDue)}</b>
            <small>balances on upcoming appointments</small>
          </Link>
        )}
      </div>

      {needs.length > 0 && (
        <details className="dash-needs n-needs glass glass-dim" open>
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 pt-4 pb-2 lg:px-5">
            <h2 className="admin-h2">Needs you</h2>
            <span className="flex items-center gap-2">
              <span className="count-pill" aria-label={`${needs.length} things`}>
                {needs.length}
              </span>
              <span className="dash-needs-chevron">{ICON.chevronUp}</span>
            </span>
          </summary>
          <ul className="divide-y divide-ink/10 px-4 pb-2 lg:px-5">
            {needs.map((item) => (
              <li key={item.href}>
                <Link className="dash-row" href={item.href}>
                  <span className="text-soft">{item.icon}</span>
                  <span className="min-w-0 flex-1">{item.text}</span>
                  <span className="row-pill">{item.action}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="n-grid n-two">
        <YearChart months={months} owner={owner} />
        <WeekChart days={days} />
      </div>

      <div className="n-grid n-board">
        {lanes.map((lane) => (
          <section key={lane.label} className="n-lane" aria-label={lane.label}>
            <h3>
              {lane.label}
              <small>{lane.items.length}</small>
            </h3>
            {lane.items.length === 0 && <p className="n-empty">{lane.empty}</p>}
            {lane.items.map((booking) => (
              <Link key={booking.id} className="n-tile" href={`/admin/schedule/${booking.id}/`}>
                <span className="flex items-center justify-between gap-2 text-[0.8125rem] text-soft">
                  {lane.label === 'Today' ? formatTime(booking.start) : `${formatDay(booking.start).split(',')[0]}, ${formatTime(booking.start)}`}
                  {booking.outcome && (
                    <span className="status-pill" data-status={booking.outcome}>
                      {booking.outcome === 'no-show' ? 'No-show' : 'Completed'}
                    </span>
                  )}
                  {booking.requestedStart && <span className="status-pill" data-status="pending">Asked to move</span>}
                </span>
                <b className="font-medium">{booking.clientName}</b>
                <span className="text-soft">{booking.styleLabel}</span>
                <span className="n-foot">{paymentText(booking)}</span>
              </Link>
            ))}
          </section>
        ))}
      </div>

      {pickups.length > 0 && (
        <section id="pickups" className="glass glass-dim glass-pad scroll-mt-6" aria-labelledby="pickups-title">
          <h2 id="pickups-title" className="admin-h2">
            Pickups
          </h2>
          <ul className="mt-2 divide-y divide-ink/10">
            {pickups.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="text-soft">{ICON.box}</span>
                <div className="min-w-[11rem] flex-1">
                  <Link className="font-medium text-ink no-underline" href={`/admin/clients/${encodeURIComponent(order.clientEmail.toLowerCase())}/`}>
                    {order.clientName}
                  </Link>
                  <p className="text-[0.9375rem] text-soft">{order.products.map((product) => `${product.quantity} × ${product.name}`).join(', ')}</p>
                </div>
                <form action={markPickedUp.bind(null, order.id)}>
                  <button className="btn btn-sm" type="submit">
                    {ICON.tick}
                    Picked up
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Coupons are Ruth's, so her team doesn't see this. */}
      {owner && coupons && (
        <section className="glass glass-dim flex flex-wrap items-center gap-3 px-4 py-3 lg:px-5" aria-label="Offer">
          <span className="text-soft">{ICON.tag}</span>
          <p className="min-w-[11rem] flex-1 text-[0.9375rem]">
            {offer ? (
              <>
                <b>{offer.code}</b> · {offer.label}
                {offer.endsOn ? ` until ${formatDay(`${offer.endsOn}T00:00`)}` : ''}
              </>
            ) : (
              <span className="text-soft">No offer running</span>
            )}
          </p>
          <Link className="btn btn-outline btn-sm sm:ml-auto" href="/admin/coupons/">
            Coupons
            {ICON.chevron}
          </Link>
        </section>
      )}
    </div>
  );
}
