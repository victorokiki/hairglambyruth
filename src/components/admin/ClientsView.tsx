import { hasFeature } from '@/lib/platform';
import { site } from '@/data/site';
import { CalendarDays, TicketPercent, ChevronLeft, ChevronRight, Clock3, Coins, Crown, Mail, MessageSquare, Pencil, Phone, Plus, Search, Star, Users } from 'lucide-react';
import { Icon } from '@/components/icons';
import Link from 'next/link';
import { undoNoteAction } from '@/app/admin/actions';
import { toggleVip, undoVip } from '@/app/admin/clients/actions';
import { paymentText } from '@/components/admin/BookingRow';
import { AddNote, DeleteNote } from '@/components/admin/ClientNotes';
import Notice from '@/components/Notice';
import Switch from '@/components/Switch';
import { formatAmount } from '@/data/services';
import { type ClientSummary, getClient, listClients } from '@/lib/admin';
import type { Booking } from '@/lib/schedule';
import { formatTime, nowAtSalon } from '@/lib/schedule-time';
import { canUndo } from '@/lib/undo';

// Ruth's clients: a searchable list on the left, and the chosen client beside it with tabs for their
// bookings, payments and notes. On a phone the list and the client are separate screens.

const PER_PAGE = 20;
const ACTIVE_DAYS = 90;
const FILTERS = [
  ['all', 'All'],
  ['active', 'Active'],
  ['upcoming', 'Upcoming'],
  ['vip', 'VIP'],
  ['inactive', 'Inactive'],
] as const;
type Filter = (typeof FILTERS)[number][0];
const TABS = [
  ['overview', 'Overview'],
  ['bookings', 'Bookings'],
  ['payments', 'Payments'],
  ['notes', 'Notes'],
] as const;
type Tab = (typeof TABS)[number][0];

const noteMessages: Record<string, { text: string; bad?: boolean }> = {
  deleted: { text: 'Note deleted.' },
  undone: { text: 'Undone.' },
  'undo-expired': { text: 'That can’t be undone any more. Undo works once, within an hour.', bad: true },
};
const clientMessages: Record<string, { text: string; bad?: boolean }> = {
  'vip-on': { text: 'Tagged VIP.' },
  'vip-off': { text: 'VIP tag removed.' },
  undone: { text: 'Undone.' },
  'undo-expired': { text: 'That can’t be undone any more. Undo works once, within an hour.', bad: true },
};

const shortDate = (date: string) =>
  new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date.slice(0, 10)}T12:00:00Z`));
const noteDate = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: site.timeZone });
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('') || '?';
// The same soft colour for a client every time.
const tone = (email: string) => [...email].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5;

const ICON = {
  people: <Icon icon={Users} size="content" />,
  calendar: <Icon icon={CalendarDays} size="content" />,
  clock: <Icon icon={Clock3} size="content" />,
  star: <Icon icon={Star} size="content" />,
  crown: <Icon icon={Crown} size="status" />,
  coins: <Icon icon={Coins} size="content" />,
  phone: <Icon icon={Phone} size="button" />,
  mail: <Icon icon={Mail} size="button" />,
  chat: <Icon icon={MessageSquare} size="content" />,
  call: <Icon icon={Phone} size="content" />,
  plus: <Icon icon={Plus} size="button" />,
  search: <Icon icon={Search} size="field" />,
  chevron: <Icon icon={ChevronRight} size="button" />,
  left: <Icon icon={ChevronLeft} size="button" />,
  note: <Icon icon={Pencil} size="content" />,
};

// One booking in the client's list: date, time, style and how it stands. Opens it in the calendar.
function VisitRow({ booking, now }: { booking: Booking; now: string }) {
  const status =
    booking.status === 'cancelled'
      ? 'cancelled'
      : booking.outcome === 'completed'
        ? 'completed'
        : booking.outcome === 'no-show'
          ? 'no-show'
          : booking.requestedStart || booking.start < now
            ? 'pending'
            : 'confirmed';
  const label = { cancelled: 'Cancelled', completed: 'Completed', 'no-show': 'No-show', pending: 'Needs action', confirmed: 'Confirmed' }[status];
  return (
    <li>
      <Link className="cl-visit" href={`/admin/schedule/?date=${booking.start.slice(0, 10)}&sel=${booking.id}`}>
        <span className="cl-visit-date">
          <b>{shortDate(booking.start).replace(/, \d{4}$/, '')}</b>
          <span>{formatTime(booking.start)}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{booking.styleLabel}</span>
          <span className="block text-[0.8125rem] text-soft">{paymentText(booking)}</span>
        </span>
        <span className="status-pill" data-status={status}>
          {label}
        </span>
      </Link>
    </li>
  );
}

function Vip() {
  return (
    <span className="vip-pill">
      {ICON.crown}
      VIP
    </span>
  );
}

type Props = {
  // The client whose page this is, from /admin/clients/[email]/. None on the list page.
  selectedEmail: string | null;
  params: { q?: string; filter?: string; page?: string; show?: string; note?: string; client?: string; undo?: string };
  owner: boolean;
};

export default async function ClientsView({ selectedEmail, params, owner }: Props) {
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
  const filter: Filter = FILTERS.some(([key]) => key === params.filter) ? (params.filter as Filter) : 'all';
  const all = await listClients(q);
  const now = nowAtSalon();
  const since = new Date(Date.now() - ACTIVE_DAYS * 86_400_000).toISOString().slice(0, 10);
  const isActive = (client: ClientSummary) => Boolean(client.nextVisit) || (client.lastVisit !== null && client.lastVisit >= since);
  const groups: Record<Filter, ClientSummary[]> = {
    all,
    active: all.filter(isActive),
    upcoming: all.filter((client) => client.nextVisit),
    vip: all.filter((client) => client.vip),
    inactive: all.filter((client) => !isActive(client)),
  };
  const list = groups[filter];
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const pageNumber = Math.min(pages, Math.max(1, Number(params.page) || 1));
  const shown = list.slice((pageNumber - 1) * PER_PAGE, pageNumber * PER_PAGE);

  // Links keep the search, filter and page, so moving between clients doesn't lose Ruth's place.
  const keep = (change: Record<string, string> = {}) => {
    const out = new URLSearchParams();
    const next = { q, filter, page: String(pageNumber), ...change };
    if (next.q) out.set('q', next.q);
    if (next.filter && next.filter !== 'all') out.set('filter', next.filter);
    if (next.page && next.page !== '1') out.set('page', next.page);
    if ('show' in change && change.show && change.show !== 'overview') out.set('show', change.show);
    const text = out.toString();
    return text ? `?${text}` : '';
  };
  const clientHref = (email: string, show = '') => `/admin/clients/${encodeURIComponent(email)}/${keep({ show })}`;
  const listHref = (change: Record<string, string> = {}) => `/admin/clients/${keep(change)}`;

  // On a computer the first client shows beside the list until Ruth picks one. On a phone the list shows alone.
  const chosenEmail = selectedEmail ?? shown[0]?.email ?? null;
  const client = chosenEmail ? await getClient(chosenEmail) : null;
  const tab: Tab = TABS.some(([key]) => key === params.show) && (params.show !== 'payments' || owner) ? (params.show as Tab) : 'overview';

  const noteNotice = typeof params.note === 'string' ? noteMessages[params.note] : undefined;
  const clientNotice = typeof params.client === 'string' ? clientMessages[params.client] : undefined;
  const undoable = typeof params.undo === 'string' && (await canUndo(params.undo, 'admin')) ? params.undo : null;

  const stats = [
    { key: 'all', label: 'Total', value: all.length, icon: ICON.people },
    { key: 'active', label: 'Active', value: groups.active.length, icon: ICON.calendar },
    { key: 'upcoming', label: 'Upcoming', value: groups.upcoming.length, icon: ICON.clock },
    { key: 'vip', label: 'VIP', value: groups.vip.length, icon: ICON.star },
  ] as const;

  return (
    <div className="grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-4 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="admin-title">Clients</h1>
        <div className="flex items-center gap-2 max-sm:contents">
          <form className="cal-search" action="/admin/clients/" role="search">
            {ICON.search}
            <label className="sr-only" htmlFor="client-q">
              Search clients, phone or email
            </label>
            <input id="client-q" name="q" type="search" defaultValue={q} maxLength={100} placeholder="Search clients, phone or email" />
          </form>
          <Link className="btn shrink-0 gap-2 max-sm:!px-4" href="/admin/schedule/new/">
            {ICON.plus}
            <span>
              New<span className="max-sm:hidden"> booking</span>
            </span>
          </Link>
        </div>
      </div>

      {noteNotice && <Notice text={noteNotice.text} bad={noteNotice.bad} undo={undoable && chosenEmail ? undoNoteAction.bind(null, chosenEmail, undoable) : undefined} />}
      {clientNotice && <Notice text={clientNotice.text} bad={clientNotice.bad} undo={undoable && chosenEmail ? undoVip.bind(null, chosenEmail, undoable) : undefined} />}

      <div className="cl-stats" data-hide-phone={selectedEmail ? true : undefined}>
        {stats.map((stat) => (
          <Link key={stat.key} className="dash-stat glass glass-dim" href={listHref({ filter: stat.key, page: '1' })} scroll={false} aria-current={filter === stat.key ? 'true' : undefined}>
            <span className="icon-box">{stat.icon}</span>
            <span className="min-w-0">
              <b className="block">{stat.value}</b>
              <span className="block text-[0.875rem]">{stat.label}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="cl-layout" data-chosen={selectedEmail ? 'yes' : undefined}>
        {/* ---- The list */}
        <section className="cl-list" aria-label="Clients">
          <nav className="cl-chips" aria-label="Show">
            {FILTERS.map(([key, label]) => (
              <Link key={key} href={listHref({ filter: key, page: '1' })} scroll={false} aria-current={filter === key ? 'page' : undefined}>
                {label} ({groups[key].length})
              </Link>
            ))}
          </nav>
          {/* Ruth's VIPs, a coupon away. Coupons are Ruth's, so her team doesn't see this. */}
          {filter === 'vip' && owner && (await hasFeature('coupons')) && groups.vip.length > 0 && (
            <Link className="btn btn-outline btn-sm justify-self-start gap-2" href="/admin/coupons/?for=vip#new-coupon">
              <Icon icon={TicketPercent} size="button" />
              Coupon for VIPs
            </Link>
          )}
          {q && (
            <p className="text-[0.9375rem]">
              {list.length === 1 ? '1 client' : `${list.length} clients`} for “{q}”. <Link href={listHref({ q: '', page: '1' })}>Clear search</Link>
            </p>
          )}
          {shown.length === 0 ? (
            <p className="glass glass-dim glass-pad text-soft">{q ? 'Nobody matches that search.' : 'No clients here yet.'}</p>
          ) : (
            <ul className="grid gap-2">
              {shown.map((item) => (
                <li key={item.email}>
                  <Link
                    className="cl-card glass glass-dim"
                    href={clientHref(item.email)}
                    data-keep-scroll="wide"
                    aria-current={item.email === chosenEmail ? 'true' : undefined}
                  >
                    <span className="cl-avatar" data-tone={tone(item.email)} aria-hidden="true">
                      {initials(item.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <b className="font-semibold">{item.name}</b>
                        {item.vip && <Vip />}
                      </span>
                      <span className="flex items-center gap-1.5 text-[0.875rem]">
                        {item.nextVisit ? (
                          <>
                            <Icon icon={CalendarDays} size="button" />
                            Next: {shortDate(item.nextVisit).replace(/, \d{4}$/, '')}, {formatTime(item.nextVisit)}
                          </>
                        ) : (
                          <span className="text-soft italic">No upcoming booking</span>
                        )}
                      </span>
                      <span className="block text-[0.8125rem] text-soft">
                        {item.visits === 1 ? '1 visit' : `${item.visits} visits`}
                        {owner && ` · ${formatAmount(item.spentCents)} spent`}
                        {item.noShows > 0 && ` · ${item.noShows === 1 ? '1 no-show' : `${item.noShows} no-shows`}`}
                      </span>
                    </span>
                    {ICON.chevron}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {pages > 1 && (
            <nav className="cl-pages" aria-label="Pages">
              <Link className="cal-arrow" href={listHref({ page: String(Math.max(1, pageNumber - 1)) })} aria-label="Previous page" aria-disabled={pageNumber === 1}>
                {ICON.left}
              </Link>
              {Array.from({ length: pages }, (_, index) => index + 1)
                .filter((n) => n === 1 || n === pages || Math.abs(n - pageNumber) <= 1)
                .map((n, index, kept) => (
                  <span key={n} className="contents">
                    {index > 0 && n - kept[index - 1]! > 1 && <span className="text-soft">…</span>}
                    <Link href={listHref({ page: String(n) })} aria-current={n === pageNumber ? 'page' : undefined}>
                      {n}
                    </Link>
                  </span>
                ))}
              <Link className="cal-arrow" href={listHref({ page: String(Math.min(pages, pageNumber + 1)) })} aria-label="Next page" aria-disabled={pageNumber === pages}>
                {ICON.chevron}
              </Link>
            </nav>
          )}
        </section>

        {/* ---- The chosen client */}
        {client && chosenEmail && (
          <section className="cl-detail" aria-labelledby="client-name">
            {selectedEmail && (
              <Link className="back-link cl-back" href={listHref()}>
                All clients
              </Link>
            )}
            {(() => {
              const upcoming = client.bookings.filter((b) => b.status === 'confirmed' && b.start >= now).reverse();
              const past = client.bookings.filter((b) => b.status === 'confirmed' && b.start < now);
              const cancelled = client.bookings.filter((b) => b.status === 'cancelled').length;
              const visits = past.filter((b) => b.outcome !== 'no-show').length;
              const noShows = past.filter((b) => b.outcome === 'no-show').length;
              const paidBookings = client.bookings.filter((b) => b.status === 'confirmed' && b.depositCents + b.onlinePaidCents + b.balancePaidCents > 0);
              const spent =
                paidBookings.reduce((sum, b) => sum + b.depositCents + b.onlinePaidCents + b.balancePaidCents, 0) +
                client.orders.reduce((sum, order) => sum + order.productsCents, 0);
              const phone = client.phone.replace(/[^\d+]/g, '');
              const book = `/admin/schedule/new/?${new URLSearchParams({ name: client.name, email: chosenEmail, phone: client.phone })}`;
              const next = upcoming[0];
              const latestNote = client.notes[0];
              return (
                <>
                  <div className="glass glass-dim glass-pad cl-head">
                    <div className="flex items-start gap-4">
                      <span className="cl-avatar cl-avatar-lg" data-tone={tone(chosenEmail)} aria-hidden="true">
                        {initials(client.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 id="client-name" className="flex flex-wrap items-center gap-2 text-[1.5rem] leading-tight font-semibold">
                          {client.name}
                          {client.vip && <Vip />}
                        </h2>
                        {client.phone && (
                          <a className="mt-1 flex items-center gap-2 text-ink no-underline" href={`tel:${phone}`}>
                            {ICON.phone}
                            {client.phone}
                          </a>
                        )}
                        <a className="flex items-center gap-2 text-ink no-underline" href={`mailto:${chosenEmail}`}>
                          {ICON.mail}
                          {chosenEmail}
                        </a>
                      </div>
                    </div>
                    <div className="cl-actions">
                      <Link className="btn gap-2" href={book}>
                        {ICON.plus}
                        <span className="max-sm:hidden">New booking</span>
                        <span className="sm:hidden">Book</span>
                      </Link>
                      {phone ? (
                        <a className="btn btn-outline gap-2" href={`sms:${phone}`}>
                          {ICON.chat}
                          Message
                        </a>
                      ) : (
                        <a className="btn btn-outline gap-2" href={`mailto:${chosenEmail}`}>
                          {ICON.chat}
                          Email
                        </a>
                      )}
                      {phone && (
                        <a className="btn btn-outline gap-2" href={`tel:${phone}`}>
                          {ICON.call}
                          Call
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="glass glass-dim glass-pad">
                    <nav className="cl-tabs" aria-label="Client">
                      {TABS.filter(([key]) => key !== 'payments' || owner).map(([key, label]) => (
                        <Link key={key} href={clientHref(chosenEmail, key)} aria-current={tab === key ? 'page' : undefined} scroll={false}>
                          {label}
                        </Link>
                      ))}
                    </nav>

                    {tab === 'overview' && (
                      <div className="mt-4 grid gap-4">
                        <div className="cl-figures">
                          <div>
                            <span className="icon-box">{ICON.calendar}</span>
                            <b>{visits}</b>
                            <span>{visits === 1 ? 'Visit' : 'Total visits'}</span>
                          </div>
                          {owner && (
                            <div>
                              <span className="icon-box">{ICON.coins}</span>
                              <b>{formatAmount(spent)}</b>
                              <span>Total spent</span>
                            </div>
                          )}
                          <div data-next={next ? true : undefined}>
                            <span className="icon-box">{ICON.clock}</span>
                            <b>{next ? shortDate(next.start) : 'None'}</b>
                            <span>Next visit</span>
                          </div>
                        </div>

                        <section aria-labelledby="client-details">
                          <h3 id="client-details" className="admin-h2 !text-[1.125rem]">
                            Client details
                          </h3>
                          <dl className="cl-details">
                            <div>
                              <dt>Full name</dt>
                              <dd>{client.name}</dd>
                            </div>
                            <div>
                              <dt>Phone</dt>
                              <dd>{client.phone || '—'}</dd>
                            </div>
                            <div>
                              <dt>Email</dt>
                              <dd>{chosenEmail}</dd>
                            </div>
                            <div>
                              <dt>Account</dt>
                              <dd>{client.user ? 'Has an account' : 'No account'}</dd>
                            </div>
                            <div>
                              <dt>Offer emails</dt>
                              <dd>{client.optedOut ? 'Unsubscribed' : 'Can receive'}</dd>
                            </div>
                            <div>
                              <dt>No-shows · cancelled</dt>
                              <dd>
                                {noShows} · {cancelled}
                              </dd>
                            </div>
                            <div>
                              <dt>Client tag</dt>
                              <dd>
                                <form action={toggleVip.bind(null, chosenEmail, !client.vip)}>
                                  <Switch on={client.vip} label="VIP" />
                                </form>
                              </dd>
                            </div>
                          </dl>
                        </section>

                        <section className="cl-prefs" aria-labelledby="client-prefs">
                          <h3 id="client-prefs" className="flex items-center gap-2 text-[1rem] font-semibold">
                            {ICON.note}
                            Preferences and notes
                          </h3>
                          {client.user?.hairNotes && (
                            <p className="whitespace-pre-wrap">
                              <span className="text-soft">From their account: </span>
                              {client.user.hairNotes}
                            </p>
                          )}
                          {latestNote ? <p className="whitespace-pre-wrap">{latestNote.body}</p> : !client.user?.hairNotes && <p className="text-soft">No notes yet.</p>}
                          <Link className="text-[0.9375rem]" href={clientHref(chosenEmail, 'notes')} scroll={false}>
                            {client.notes.length > 1 ? `All ${client.notes.length} notes` : 'Add a note'}
                          </Link>
                        </section>
                      </div>
                    )}

                    {tab === 'bookings' && (
                      <div className="mt-3 grid gap-4">
                        <section aria-labelledby="client-upcoming">
                          <h3 id="client-upcoming" className="text-[1rem] font-semibold">
                            Coming up
                          </h3>
                          {upcoming.length === 0 ? (
                            <p className="mt-1 text-soft">Nothing booked.</p>
                          ) : (
                            <ul className="divide-y divide-ink/12">
                              {upcoming.map((booking) => (
                                <VisitRow key={booking.id} booking={booking} now={now} />
                              ))}
                            </ul>
                          )}
                        </section>
                        <section aria-labelledby="client-past">
                          <h3 id="client-past" className="text-[1rem] font-semibold">
                            Past visits
                          </h3>
                          {past.length === 0 ? (
                            <p className="mt-1 text-soft">No visits yet.</p>
                          ) : (
                            <ul className="divide-y divide-ink/12">
                              {past.map((booking) => (
                                <VisitRow key={booking.id} booking={booking} now={now} />
                              ))}
                            </ul>
                          )}
                          {cancelled > 0 && <p className="mt-2 text-[0.875rem] text-soft">{cancelled === 1 ? '1 cancelled booking' : `${cancelled} cancelled bookings`}</p>}
                        </section>
                      </div>
                    )}

                    {tab === 'payments' && owner && (
                      <div className="mt-3">
                        {paidBookings.length === 0 && client.orders.length === 0 ? (
                          <p className="text-soft">No payments yet.</p>
                        ) : (
                          <>
                            <ul className="divide-y divide-ink/12">
                              {paidBookings.map((booking) => (
                                <li key={booking.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                                  <span className="min-w-0">
                                    <Link className="font-medium" href={`/admin/schedule/${booking.id}/`}>
                                      {booking.styleLabel}
                                    </Link>
                                    <span className="block text-[0.875rem] text-soft">
                                      {shortDate(booking.start)} ·{' '}
                                      {[
                                        booking.depositCents && `deposit ${formatAmount(booking.depositCents)}`,
                                        booking.onlinePaidCents && `online ${formatAmount(booking.onlinePaidCents)}`,
                                        booking.balancePaidCents && `at visit ${formatAmount(booking.balancePaidCents)}`,
                                      ]
                                        .filter(Boolean)
                                        .join(', ')}
                                    </span>
                                  </span>
                                  <b className="tabular-nums">{formatAmount(booking.depositCents + booking.onlinePaidCents + booking.balancePaidCents)}</b>
                                </li>
                              ))}
                              {client.orders.map((order) => (
                                <li key={order.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                                  <span className="min-w-0">
                                    <span className="font-medium">Shop order</span>
                                    <span className="block text-[0.875rem] text-soft">
                                      {shortDate(order.day)} · {order.products.map((p) => `${p.quantity} × ${p.name}`).join(', ')}
                                      {order.pickedUp ? '' : ' · not picked up yet'}
                                    </span>
                                  </span>
                                  <b className="tabular-nums">{formatAmount(order.productsCents)}</b>
                                </li>
                              ))}
                            </ul>
                            <div className="mt-2 flex justify-between border-t border-ink/18 pt-3 font-semibold">
                              <span>Total spent</span>
                              <span className="tabular-nums">{formatAmount(spent)}</span>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {tab === 'notes' && (
                      <div className="mt-4 grid gap-4">
                        {client.user?.hairNotes && (
                          <p className="cl-prefs whitespace-pre-wrap">
                            <span className="text-soft">From their account: </span>
                            {client.user.hairNotes}
                          </p>
                        )}
                        <AddNote clientEmail={chosenEmail} />
                        {client.notes.length > 0 && (
                          <ul className="divide-y divide-ink/12 border-t border-ink/12">
                            {client.notes.map((item) => (
                              <li key={item.id} className="py-3">
                                <p className="whitespace-pre-wrap">{item.body}</p>
                                <div className="mt-1 flex flex-wrap items-center justify-between gap-3 text-[0.875rem] text-soft">
                                  <span>{noteDate.format(item.createdAt)}</span>
                                  <DeleteNote clientEmail={chosenEmail} noteId={item.id} />
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </section>
        )}
      </div>
    </div>
  );
}
