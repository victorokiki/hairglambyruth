import { CalendarDays, Check, ChevronLeft, ChevronRight, CircleCheck, CircleX, Clock3, Ellipsis, Hourglass, Lock, MessageSquare, NotebookText, Phone, Plus, Search, Tag, UserX, Wallet, X } from 'lucide-react';
import { Icon } from '@/components/icons';
import type { RowDataPacket } from 'mysql2/promise';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { requireTeam } from '@/lib/session';
import { approveRequest, cancelAppointment, declineRequest, markOutcome } from '@/app/admin/schedule/actions';
import BookingRow from '@/components/admin/BookingRow';
import CalendarControls from '@/components/admin/CalendarControls';
import ConfirmButton from '@/components/admin/ConfirmButton';
import ScheduleNotice from '@/components/admin/ScheduleNotice';
import { privateMeta } from '@/components/auth/AuthPage';
import { formatAmount } from '@/data/services';
import { balanceLeft, getBlockedBetween, getCalendarBookings, searchBookings } from '@/lib/admin';
import { db } from '@/lib/db';
import { BOOKING_COLUMNS, type Booking, getRescheduleRequests, getWorkingHours, toBooking, toDb } from '@/lib/schedule';
import { addDays, formatDay, formatTime, formatWhen, nowAtSalon, weekdayOf } from '@/lib/schedule-time';
import { adminWaitlist } from '@/lib/waitlist';

export const metadata = privateMeta('Appointments');

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;
const ID = /^[0-9a-f-]{36}$/;
type Status = 'confirmed' | 'pending' | 'completed' | 'no-show' | 'cancelled';
const FILTERS = ['all', 'confirmed', 'pending', 'completed', 'no-show', 'cancelled'] as const;

const STATUS_LABEL: Record<Status, string> = {
  confirmed: 'Confirmed',
  pending: 'Needs action',
  completed: 'Completed',
  'no-show': 'No-show',
  cancelled: 'Cancelled',
};

// Needs action: a reschedule request to answer, or a past visit not yet marked completed or no-show.
const statusOf = (booking: Booking, now: string): Status => {
  if (booking.status === 'cancelled') return 'cancelled';
  if (booking.outcome === 'completed') return 'completed';
  if (booking.outcome === 'no-show') return 'no-show';
  if (booking.requestedStart || booking.start < now) return 'pending';
  return 'confirmed';
};

const minutes = (local: string) => Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16));
const monthTitle = (month: string) =>
  new Intl.DateTimeFormat('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-15T12:00:00Z`));
const short = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-CA', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
const shiftMonth = (date: string, by: number) => {
  const d = new Date(`${date.slice(0, 7)}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 10);
};
const daysIn = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
// Weeks start on Monday, as in Ruth's working week.
const mondayOf = (date: string) => addDays(date, -((weekdayOf(date) + 6) % 7));

const ICON = {
  calendar: <Icon icon={CalendarDays} size="content" />,
  check: <Icon icon={CircleCheck} size="content" />,
  hourglass: <Icon icon={Hourglass} size="content" />,
  cancel: <Icon icon={CircleX} size="content" />,
  left: <Icon icon={ChevronLeft} size="content" />,
  right: <Icon icon={ChevronRight} size="content" />,
  plus: <Icon icon={Plus} size="button" />,
  search: <Icon icon={Search} size="field" />,
  clock: <Icon icon={Clock3} size="content" />,
  tag: <Icon icon={Tag} size="content" />,
  wallet: <Icon icon={Wallet} size="content" />,
  phone: <Icon icon={Phone} size="content" />,
  chat: <Icon icon={MessageSquare} size="content" />,
  note: <Icon icon={NotebookText} size="content" />,
  lock: <Icon icon={Lock} size="content" />,
  more: <Icon icon={Ellipsis} size="content" />,
  close: <Icon icon={X} size="content" />,
  tick: <Icon icon={Check} size="button" />,
  done: <Icon icon={Check} size="content" />,
  noShow: <Icon icon={UserX} size="content" />,
};

type Params = { view?: string; date?: string; sel?: string; status?: string; q?: string; month?: string; day?: string; week?: string; message?: string; undo?: string };

export default async function Appointments({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  // Hours and time off are Ruth's to change.
  const owner = (await requireTeam()).role === 'admin';
  const now = nowAtSalon();
  const today = now.slice(0, 10);

  // Older addresses still work: ?day= (from Today) opens that day's month with the day chosen, ?month= that month.
  const legacyDay = [params.day, params.week].find((value): value is string => typeof value === 'string' && DATE.test(value));
  const legacyMonth = typeof params.month === 'string' && MONTH.test(params.month) ? `${params.month}-01` : null;
  const date = (typeof params.date === 'string' && DATE.test(params.date) ? params.date : null) ?? legacyDay ?? legacyMonth ?? today;
  const status = FILTERS.includes(params.status as (typeof FILTERS)[number]) ? (params.status as (typeof FILTERS)[number]) : 'all';
  const query = typeof params.q === 'string' ? params.q.trim().slice(0, 80) : '';
  const selId = typeof params.sel === 'string' && ID.test(params.sel) ? params.sel : null;

  // The days on screen: the month, padded to whole weeks from Monday.
  const from = mondayOf(`${date.slice(0, 7)}-01`);
  const monthLast = addDays(`${date.slice(0, 7)}-01`, daysIn(date.slice(0, 7)) - 1);
  const to = addDays(mondayOf(monthLast), 6);
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);

  const [requests, all, blocked, hours, waitlist, found, unmarkedRows] = await Promise.all([
    getRescheduleRequests(),
    getCalendarBookings(from, addDays(to, 1)),
    getBlockedBetween(from, addDays(to, 1)),
    getWorkingHours(),
    adminWaitlist().catch(() => []),
    query ? searchBookings(query) : Promise.resolve([] as Booking[]),
    params.view === 'unmarked'
      ? db().query<RowDataPacket[]>(
          `SELECT ${BOOKING_COLUMNS} FROM booking WHERE status = 'confirmed' AND startsAt < ? AND outcome IS NULL ORDER BY startsAt DESC LIMIT 100`,
          [toDb(now)],
        )
      : Promise.resolve([[]] as unknown as [RowDataPacket[]]),
  ]);
  const unmarked = unmarkedRows[0].map(toBooking);

  // All shows everything, cancelled ones too (dashed and crossed out), so it matches This month.
  const shown = all.filter((booking) => status === 'all' || statusOf(booking, now) === status);
  const selected = selId ? (all.find((booking) => booking.id === selId) ?? found.find((booking) => booking.id === selId)) : undefined;

  // Every link keeps the view, date, filter and search, changing only what it says.
  const href = (change: Partial<Record<'date' | 'sel' | 'status' | 'q', string>>) => {
    const next = { date, status, q: query, sel: selId ?? '', ...change };
    const out = new URLSearchParams();
    if (next.date !== today) out.set('date', next.date);
    if (next.status && next.status !== 'all') out.set('status', next.status);
    if (next.q) out.set('q', next.q);
    if (next.sel) out.set('sel', next.sel);
    const text = out.toString();
    return `/admin/schedule/${text ? `?${text}` : ''}`;
  };
  const here = href({});

  // The numbers for what's on screen. Each one filters the calendar.
  const inRange = all.filter((booking) => booking.start.startsWith(date.slice(0, 7)));
  const count = (s: Status) => inRange.filter((booking) => statusOf(booking, now) === s).length;
  // Every booking for the month, cancelled ones too, so it's the other five added together.
  const booked = inRange.length;
  const stats: { key: (typeof FILTERS)[number]; label: string; value: number; note?: string; icon: ReactNode }[] = [
    { key: 'all', label: date.startsWith(today.slice(0, 7)) ? 'This month' : monthTitle(date.slice(0, 7)).split(' ')[0], value: booked, note: booked === 1 ? 'booking' : 'bookings', icon: ICON.calendar },
    { key: 'confirmed', label: 'Confirmed', value: count('confirmed'), icon: ICON.check },
    { key: 'pending', label: 'Needs action', value: count('pending'), icon: ICON.hourglass },
    { key: 'completed', label: 'Completed', value: count('completed'), icon: ICON.done },
    { key: 'no-show', label: 'No-show', value: count('no-show'), icon: ICON.noShow },
    { key: 'cancelled', label: 'Cancelled', value: count('cancelled'), icon: ICON.cancel },
  ];

  // Waiting people per day, with the first open time to offer.
  const waiting = new Map<string, number>();
  for (const entry of waitlist) waiting.set(entry.day, (waiting.get(entry.day) ?? 0) + 1);

  // Closed: not a working day, or a whole day off.
  const isClosed = (day: string) =>
    !hours.get(weekdayOf(day))?.isOpen || blocked.some((block) => block.start <= `${day}T00:00` && block.end >= `${day}T23:59`);
  const dayBookings = (day: string) => shown.filter((booking) => booking.start.startsWith(day));
  const dayBlocks = (day: string) => blocked.filter((block) => block.start.slice(0, 10) <= day && block.end.slice(0, 10) >= day);


  const event = (booking: Booking) => {
    const s = statusOf(booking, now);
    return (
      <Link
        key={booking.id}
        className="cal-ev"
        data-status={s}
        aria-current={booking.id === selId ? 'true' : undefined}
        href={href({ sel: booking.id, date: booking.start.slice(0, 10) })}
        scroll={false}
        aria-label={`${booking.clientName}, ${booking.styleLabel}, ${formatTime(booking.start)}, ${STATUS_LABEL[s]}`}
      >
        <b>
          {s === 'completed' && ICON.tick}
          {booking.clientName}
        </b>
        <span>{booking.styleLabel}</span>
        <span className="tabular-nums">
          {formatTime(booking.start)} – {formatTime(booking.end)}
        </span>
      </Link>
    );
  };

  const waitChip = (day: string) => {
    const n = waiting.get(day);
    if (!n) return null;
    return (
      <Link className="wait-chip" href={`/admin/waitlist/#day-${day}`}>
        <Icon icon={Hourglass} size="status" />
        {n} waiting
      </Link>
    );
  };

  // The chosen day's appointments, under the month.
  function DayList({ day }: { day: string }) {
    const list = dayBookings(day);
    const blocks = dayBlocks(day);
    return (
      <section className="cal-daylist" aria-label={formatDay(`${day}T00:00`)}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-medium">{formatDay(`${day}T00:00`)}</p>
          {waitChip(day)}
        </div>
        {list.length === 0 && blocks.length === 0 && <p className="text-soft">{isClosed(day) ? 'Closed' : 'Nothing booked.'}</p>}
        {blocks.map((block) => (
          <p key={block.id} className="wk-block-row">
            Time off {block.start.slice(0, 10) === day ? formatTime(block.start) : ''}
            {block.end.slice(0, 10) === day ? ` – ${formatTime(block.end)}` : ''}
            {block.note ? `: ${block.note}` : ''}
          </p>
        ))}
        {list.map((booking) => event(booking))}
      </section>
    );
  }

  // ---- The month.
  const month = (
    <div className="mo">
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => (
        <span key={name} className="mo-head">
          {name}
        </span>
      ))}
      {days.map((day) => {
        const list = dayBookings(day);
        const outside = !day.startsWith(date.slice(0, 7));
        return (
          <div
            key={day}
            className="mo-day"
            data-outside={outside || undefined}
            data-chosen={day === date || undefined}
            data-closed={(isClosed(day) && list.length === 0) || undefined}
          >
            <Link
              className="mo-num"
              href={href({ date: day, sel: '' })}
              scroll={false}
              aria-current={day === today ? 'date' : undefined}
              aria-pressed={day === date}
              aria-label={`${formatDay(`${day}T00:00`)}, ${list.length === 1 ? '1 appointment' : `${list.length} appointments`}`}
            >
              {Number(day.slice(8))}
            </Link>
            <div className="mo-events">
              {list.slice(0, 2).map((booking) => (
                <Link
                  key={booking.id}
                  className="mo-ev"
                  data-status={statusOf(booking, now)}
                  aria-current={booking.id === selId ? 'true' : undefined}
                  href={href({ sel: booking.id, date: day })}
                  scroll={false}
                >
                  <span className="tabular-nums">{formatTime(booking.start).replace(':00', '')}</span> {booking.clientName.split(' ')[0]}
                </Link>
              ))}
              {list.length > 2 && (
                <Link className="mo-more" href={href({ date: day, sel: '' })} scroll={false}>
                  +{list.length - 2} more
                </Link>
              )}
            </div>
            {/* On phones: one dot per appointment, in its status colour, up to three. */}
            <span className="mo-dots" aria-hidden="true">
              {list.slice(0, 3).map((booking) => (
                <i key={booking.id} data-status={statusOf(booking, now)} />
              ))}
            </span>
            {waitChip(day)}
          </div>
        );
      })}
    </div>
  );

  // ---- The chosen appointment, beside the calendar on a computer and as a sheet on a phone.
  const panel = selected && (() => {
    const s = statusOf(selected, now);
    const started = selected.start <= now;
    const live = selected.status === 'confirmed';
    const left = balanceLeft(selected);
    const phone = selected.clientPhone.replace(/[^\d+]/g, '');
    const hoursLong = ((minutes(selected.end) || 24 * 60) - minutes(selected.start)) / 60;
    return (
      <aside className="cal-panel" aria-labelledby="panel-title">
        <Link className="cal-panel-scrim" href={href({ sel: '' })} scroll={false} aria-label="Close" tabIndex={-1} />
        <div className="cal-panel-card glass glass-pad">
          {/* Who and what, with where it stands. */}
          <header className="sheet-head">
            <div className="min-w-0">
              <h2 id="panel-title" className="sheet-title">
                <Link className="text-ink no-underline" href={`/admin/clients/${encodeURIComponent(selected.clientEmail.toLowerCase())}/`}>
                  {selected.clientName}
                </Link>
              </h2>
              <p className="sheet-sub">
                <span>{selected.styleLabel}</span>
                <span className="status-pill" data-status={s}>
                  {selected.requestedStart && s === 'pending' ? 'Asked to move' : STATUS_LABEL[s]}
                </span>
              </p>
            </div>
            <Link className="icon-btn" href={href({ sel: '' })} scroll={false} aria-label="Close">
              {ICON.close}
            </Link>
          </header>

          {/* When, any request to move it, and how to reach the client. */}
          <ul className="sheet-list">
            <li>
              {ICON.calendar}
              <span className="min-w-0 flex-1">
                {short(selected.start.slice(0, 10), { weekday: 'short', month: 'short', day: 'numeric' })} · {formatTime(selected.start)} –{' '}
                {formatTime(selected.end)}
              </span>
              <span className="sheet-aside">{hoursLong === 1 ? '1 hr' : `${hoursLong} hrs`}</span>
            </li>
            {selected.requestedStart && (
              <li>
                {ICON.clock}
                <span className="min-w-0 flex-1">Asked for {formatWhen(selected.requestedStart)}</span>
                <a className="sheet-aside font-medium text-ink" href="#requests">
                  Answer
                </a>
              </li>
            )}
            {phone && (
              <li>
                {ICON.phone}
                <a className="min-w-0 flex-1 text-ink no-underline" href={`tel:${phone}`}>
                  {selected.clientPhone}
                </a>
                <span className="flex gap-2">
                  <a className="icon-btn" href={`sms:${phone}`} aria-label={`Text ${selected.clientName}`}>
                    {ICON.chat}
                  </a>
                  <a className="icon-btn" href={`tel:${phone}`} aria-label={`Call ${selected.clientName}`}>
                    {ICON.phone}
                  </a>
                </span>
              </li>
            )}
          </ul>

          {/* The money, in one small table with the amounts lined up on the right. */}
          <dl className="sheet-money">
            <div>
              <dt>Price</dt>
              <dd>{formatAmount(selected.totalCents)}</dd>
            </div>
            <div>
              <dt>Deposit</dt>
              <dd>{selected.depositCents ? `${formatAmount(selected.depositCents)} paid` : 'None'}</dd>
            </div>
            <div className="sheet-money-total">
              <dt>Balance</dt>
              <dd>{left === 0 ? <span className="status-pill" data-status="completed">Paid in full</span> : formatAmount(left)}</dd>
            </div>
          </dl>

          {selected.notes && (
            <div className="sheet-note">
              <p className="sheet-label">Notes</p>
              <p>{selected.notes}</p>
            </div>
          )}

          {/* One main action, the rest as secondary buttons, and cancelling kept apart at the bottom. */}
          <div className="sheet-actions">
            {live && selected.outcome !== 'completed' && (
              // Done early, even before its day: marking it completed frees its time for someone else.
              <form className="sheet-primary" action={markOutcome.bind(null, selected.id, 'completed', here)}>
                <button className="btn w-full gap-2" type="submit" aria-describedby={selected.end > now ? 'complete-note' : undefined}>
                  {ICON.tick}
                  Mark completed
                </button>
                {selected.end > now && (
                  <p id="complete-note" className="sheet-hint">
                    Finished early? This frees the time.
                  </p>
                )}
              </form>
            )}
            <div className="sheet-secondary">
              {live && !started && selected.outcome !== 'completed' && (
                <Link className="btn btn-outline gap-2" href={`/admin/schedule/${selected.id}/#change-title`}>
                  {ICON.calendar}
                  Reschedule
                </Link>
              )}
              {live && started && selected.outcome === null && (
                <form action={markOutcome.bind(null, selected.id, 'no-show', here)}>
                  <button className="btn btn-outline w-full" type="submit">
                    No-show
                  </button>
                </form>
              )}
              {live && selected.outcome !== null && (
                <form action={markOutcome.bind(null, selected.id, null, here)}>
                  <button className="btn btn-outline w-full" type="submit">
                    Clear {selected.outcome === 'completed' ? 'completed' : 'no-show'}
                  </button>
                </form>
              )}
              <Link className="btn btn-outline gap-2" href={`/admin/schedule/${selected.id}/`}>
                {ICON.more}
                Details
              </Link>
            </div>
          </div>
          {live && !started && selected.outcome !== 'completed' && (
            <div className="sheet-danger">
              <ConfirmButton
                action={cancelAppointment.bind(null, selected.id, here.replace(/[?&]sel=[^&]*/, '') || '/admin/schedule/')}
                question={`Cancel ${selected.clientName}'s appointment on ${formatWhen(selected.start)}? They'll be emailed.`}
              >
                Cancel booking
              </ConfirmButton>
            </div>
          )}
        </div>
      </aside>
    );
  })();

  return (
    <div className="grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-4 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="admin-title">Appointments</h1>
        <div className="flex items-center gap-2 max-sm:contents">
          <form className="cal-search" action="/admin/schedule/" role="search">
            {ICON.search}
            <label className="sr-only" htmlFor="cal-q">
              Search clients, phone or services
            </label>
            <input id="cal-q" name="q" type="search" defaultValue={query} placeholder="Search clients, phone or services" />
          </form>
          <Link className="btn shrink-0 gap-2 max-sm:!px-4" href="/admin/schedule/new/">
            {ICON.plus}
            <span>
              New<span className="max-sm:hidden"> booking</span>
            </span>
          </Link>
        </div>
      </div>

      <ScheduleNotice message={params.message} undo={params.undo} back={here} />

      {requests.length > 0 && (
        <section id="requests" className="grid scroll-mt-6 gap-3" aria-labelledby="requests-title">
          <h2 id="requests-title" className="admin-h2">
            Reschedule requests
          </h2>
          {requests.map((booking) => (
            <div key={booking.id} className="glass glass-dim glass-pad">
              <Link className="font-medium" href={`/admin/schedule/${booking.id}/`}>
                {booking.clientName}
              </Link>
              <p className="mt-1">
                <span className="text-soft">Booked for</span> {formatWhen(booking.start)}
              </p>
              <p className="font-medium">Asking for {formatWhen(booking.requestedStart!)}</p>
              <p className="text-soft">{booking.styleLabel}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-ink/18 pt-3">
                <form action={approveRequest.bind(null, booking.id, here)}>
                  <button className="btn" type="submit">
                    Approve
                  </button>
                </form>
                <ConfirmButton
                  action={declineRequest.bind(null, booking.id, here)}
                  question={`Decline ${booking.clientName}'s request? Their appointment stays on ${formatWhen(booking.start)}, and they'll be emailed.`}
                >
                  Decline
                </ConfirmButton>
              </div>
            </div>
          ))}
        </section>
      )}

      {params.view === 'unmarked' && (
        <section className="glass glass-dim glass-pad" aria-labelledby="unmarked-title">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="unmarked-title" className="admin-h2">
              Past appointments to mark
            </h2>
            <Link className="back-link" href="/admin/schedule/">
              Back to the calendar
            </Link>
          </div>
          {unmarked.length === 0 ? (
            <p className="mt-2">Everything is marked.</p>
          ) : (
            <ul className="mt-1 divide-y divide-ink/18">
              {unmarked.map((booking) => (
                <BookingRow key={booking.id} booking={booking} showDate />
              ))}
            </ul>
          )}
        </section>
      )}

      {query ? (
        <section className="glass glass-dim glass-pad" aria-labelledby="results-title">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="results-title" className="admin-h2">
              {found.length === 0 ? `Nothing found for “${query}”` : `${found.length === 60 ? '60+' : found.length} found for “${query}”`}
            </h2>
            <Link className="back-link" href={href({ q: '', sel: '' })}>
              Back to the calendar
            </Link>
          </div>
          <ul className="mt-1 divide-y divide-ink/18">
            {found.map((booking) => (
              <BookingRow key={booking.id} booking={booking} showDate />
            ))}
          </ul>
        </section>
      ) : (
        <>
          <div className="cal-stats">
            {stats.map((stat) => (
              <Link
                key={stat.key}
                className="dash-stat glass glass-dim"
                href={href({ status: stat.key, sel: '' })}
                aria-current={status === stat.key ? 'true' : undefined}
                scroll={false}
              >
                <span className="icon-box">{stat.icon}</span>
                <span className="min-w-0">
                  <span className="block text-[0.875rem]">{stat.label}</span>
                  <b className="block">
                    {stat.value}
                    {stat.note && <span className="ml-1.5 text-[0.9375rem] font-normal">{stat.note}</span>}
                  </b>
                </span>
              </Link>
            ))}
          </div>

          <div className="cal-toolbar glass glass-dim">
            <CalendarControls base={{ date, status, q: '' }} date={date} status={status} />
            {owner && (
              <Link className="btn btn-outline btn-sm gap-2 sm:ml-auto" href="/admin/schedule/availability/">
                {ICON.calendar}
                Manage availability
              </Link>
            )}
          </div>

          <div className="cal-layout" data-panel={panel ? 'open' : undefined}>
            <section className="glass glass-dim cal-main" aria-labelledby="range-title">
              <div className="cal-nav">
                <Link className="cal-arrow" href={href({ date: shiftMonth(date, -1), sel: '' })} scroll={false} aria-label="Previous month">
                  {ICON.left}
                </Link>
                <Link className="cal-arrow" href={href({ date: shiftMonth(date, 1), sel: '' })} scroll={false} aria-label="Next month">
                  {ICON.right}
                </Link>
                <h2 id="range-title" className="admin-h2 min-w-0 flex-1 whitespace-nowrap max-sm:text-[1.0625rem]">
                  {monthTitle(date.slice(0, 7))}
                </h2>
                {date !== today ? (
                  <Link className="btn btn-outline btn-sm shrink-0 max-sm:!px-3" href={href({ date: today, sel: '' })} scroll={false}>
                    Today
                  </Link>
                ) : (
                  <span className="today-mark">Today</span>
                )}
              </div>
              {month}
              <DayList day={date} />
              <ul className="cal-legend" aria-label="Key">
                <li data-status="selected">Selected</li>
                <li data-status="confirmed">Confirmed</li>
                <li data-status="pending">Needs action</li>
                <li data-status="completed">Completed</li>
                <li data-status="no-show">No-show</li>
                <li data-status="cancelled">Cancelled</li>
                <li data-status="closed">Time off or closed</li>
                {waitlist.length > 0 && <li data-status="waiting">Waitlist</li>}
              </ul>
            </section>
            {panel}
          </div>
        </>
      )}
    </div>
  );
}
