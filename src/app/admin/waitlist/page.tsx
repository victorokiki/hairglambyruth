import { site } from '@/data/site';
import { CalendarDays, CircleCheck, Clock3, Hourglass, MessageSquare, Phone, Send } from 'lucide-react';
import { Icon } from '@/components/icons';
import Link from 'next/link';
import { offerWaitlistTime, removeFromWaitlist, setWaitlistAuto, undoWaitlistAction, withdrawWaitlistOffer } from '@/app/admin/waitlist/actions';
import { privateMeta } from '@/components/auth/AuthPage';
import Notice from '@/components/Notice';
import Switch from '@/components/Switch';
import { formatTime, nowAtSalon } from '@/lib/schedule-time';
import { requireTeam, requireFeature } from '@/lib/session';
import { getSettings } from '@/lib/settings';
import { canUndo } from '@/lib/undo';
import { adminWaitlist, type AdminEntry, fitsPart, OFFER_HOURS, PARTS, waitlistStats } from '@/lib/waitlist';

export const metadata = privateMeta('Waitlist');

const messages: Record<string, { text: string; bad?: boolean }> = {
  offered: { text: `Offered. They’ve been emailed, and the time is held for ${OFFER_HOURS} hours.` },
  withdrawn: { text: 'Offer withdrawn. The time is open again.' },
  removed: { text: 'Removed from the waitlist.' },
  'auto-on': { text: 'Open times now go to the waitlist automatically.' },
  'auto-off': { text: 'Open times now wait for you to offer them.' },
  taken: { text: 'That time isn’t open any more.', bad: true },
  missing: { text: 'That person isn’t on the waitlist any more.', bad: true },
  undone: { text: 'Undone.' },
  'undo-taken': { text: 'That can’t be undone: the time isn’t open any more.', bad: true },
  'undo-expired': { text: 'That can’t be undone any more. Undo works once, within an hour.', bad: true },
};

const FILTERS = [
  ['all', 'All'],
  ['waiting', 'Waiting'],
  ['offered', 'Offered'],
  ['ready', 'Can offer now'],
] as const;
type Filter = (typeof FILTERS)[number][0];

const day = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-CA', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
// "4:35 PM", in Kamloops time.
const clock = (date: Date) => formatTime(date.toLocaleString('sv-SE', { timeZone: site.timeZone }).slice(0, 16).replace(' ', 'T'));
const joined = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', timeZone: site.timeZone }).format(date);
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('') || '?';
const tone = (email: string) => [...email].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5;

const ICON = {
  hourglass: <Icon icon={Hourglass} size="content" />,
  send: <Icon icon={Send} size="content" />,
  calendar: <Icon icon={CalendarDays} size="content" />,
  check: <Icon icon={CircleCheck} size="content" />,
  chat: <Icon icon={MessageSquare} size="button" />,
  phone: <Icon icon={Phone} size="button" />,
  clock: <Icon icon={Clock3} size="button" />,
};

function Person({ entry, place }: { entry: AdminEntry; place: number }) {
  const phone = entry.clientPhone.replace(/[^\d+]/g, '');
  const best = entry.openTimes[0];
  const fits = best ? fitsPart(best, entry.part) : false;
  return (
    <li className="wl-row" data-status={entry.status}>
      <span className="wl-place" aria-label={`Number ${place} in line`}>
        {place}
      </span>
      <span className="cl-avatar" data-tone={tone(entry.clientEmail)} aria-hidden="true">
        {initials(entry.clientName)}
      </span>
      <div className="wl-who">
        <Link className="font-semibold text-ink no-underline" href={`/admin/clients/${encodeURIComponent(entry.clientEmail.toLowerCase())}/`}>
          {entry.clientName}
        </Link>
        <span className="block text-[0.9375rem]">{entry.styleLabel}</span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="wl-part">{PARTS[entry.part]}</span>
          <span className="text-[0.8125rem] text-soft">Joined {joined(entry.createdAt)}</span>
        </span>
      </div>

      <div className="wl-state">
        {entry.status === 'offered' && entry.offeredStart && entry.offerExpiresAt ? (
          <span className="status-pill" data-status="pending">
            {ICON.clock}
            Offered {formatTime(entry.offeredStart)} · held until {clock(entry.offerExpiresAt)}
          </span>
        ) : best ? (
          <span className="status-pill" data-status="completed">
            {fits ? 'A time fits' : 'A time is open'}
          </span>
        ) : (
          <span className="status-pill" data-status="waiting">
            Waiting
          </span>
        )}
        <span className="flex items-center gap-1.5">
          {phone && (
            <>
              <a className="icon-btn" href={`sms:${phone}`} aria-label={`Text ${entry.clientName}`}>
                {ICON.chat}
              </a>
              <a className="icon-btn" href={`tel:${phone}`} aria-label={`Call ${entry.clientName}`}>
                {ICON.phone}
              </a>
            </>
          )}
          <form action={removeFromWaitlist.bind(null, entry.id)}>
            <button className="text-action text-action-danger ml-1 min-h-11 text-[0.9375rem]" type="submit">
              Remove
            </button>
          </form>
        </span>
      </div>

      {(entry.status === 'offered' || entry.openTimes.length > 0) && (
        <div className="wl-actions">
          {entry.status === 'offered' ? (
            <form action={withdrawWaitlistOffer.bind(null, entry.id)}>
              <button className="btn btn-outline btn-sm" type="submit">
                Withdraw offer
              </button>
            </form>
          ) : (
            entry.openTimes.slice(0, 3).map((start, index) => (
              <form key={start} action={offerWaitlistTime.bind(null, entry.id, start)}>
                <button className={`btn btn-sm gap-1.5 ${index === 0 ? '' : 'btn-outline'}`} type="submit">
                  {index === 0 && ICON.send}
                  Offer {formatTime(start)}
                </button>
              </form>
            ))
          )}
        </div>
      )}
    </li>
  );
}

export default async function Waitlist({ searchParams }: { searchParams: Promise<{ message?: string; undo?: string; show?: string }> }) {
  const user = await requireTeam();
  await requireFeature('waitlist');
  const owner = user.role === 'admin';
  const { message, undo, show } = await searchParams;
  const [entries, settings, stats] = await Promise.all([adminWaitlist(), getSettings(), waitlistStats()]);
  const notice = typeof message === 'string' ? messages[message] : undefined;
  const undoable = typeof undo === 'string' && (await canUndo(undo, 'admin')) ? undo : null;
  const today = nowAtSalon().slice(0, 10);

  const filter: Filter = FILTERS.some(([key]) => key === show) ? (show as Filter) : 'all';
  const matches = (entry: AdminEntry, which: Filter) =>
    which === 'all' ||
    (which === 'waiting' && entry.status === 'waiting') ||
    (which === 'offered' && entry.status === 'offered') ||
    (which === 'ready' && entry.status === 'waiting' && entry.openTimes.length > 0);
  const shown = entries.filter((entry) => matches(entry, filter));
  const days = [...new Set(shown.map((entry) => entry.day))];
  const href = (key: Filter) => (key === 'all' ? '/admin/waitlist/' : `/admin/waitlist/?show=${key}`);

  const tiles = [
    { label: 'Waiting', value: stats.waiting, icon: ICON.hourglass, key: 'waiting' as Filter },
    { label: 'Offered', value: stats.offered, icon: ICON.send, key: 'offered' as Filter },
    { label: 'Full days', value: stats.days, icon: ICON.calendar, key: 'all' as Filter },
    { label: 'Booked', value: stats.booked, icon: ICON.check, key: null },
  ];

  return (
    <div className="grid max-w-[72rem] grid-cols-[minmax(0,1fr)] gap-4 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="admin-title">Waitlist</h1>
        {owner && (
          <form className="wl-auto glass glass-dim" action={setWaitlistAuto.bind(null, !settings.waitlistAuto)}>
            <Switch on={settings.waitlistAuto} label="Offer open times automatically" />
          </form>
        )}
      </div>

      {notice && <Notice text={notice.text} bad={notice.bad} undo={undoable ? undoWaitlistAction.bind(null, undoable) : undefined} />}

      {settings.waitlistAuto && (
        <p className="-mt-1 text-[0.9375rem] text-soft">
          Open times go to the first person who fits. They get {OFFER_HOURS} hours to book.
        </p>
      )}

      <div className="cl-stats">
        {tiles.map((tile) =>
          tile.key ? (
            <Link key={tile.label} className="dash-stat glass glass-dim" href={href(tile.key)} scroll={false} aria-current={filter === tile.key && tile.key !== 'all' ? 'true' : undefined}>
              <span className="icon-box">{tile.icon}</span>
              <span className="min-w-0">
                <b className="block">{tile.value}</b>
                <span className="block text-[0.875rem]">{tile.label}</span>
              </span>
            </Link>
          ) : (
            <div key={tile.label} className="dash-stat glass glass-dim" title="Booked from the waitlist in the last 30 days">
              <span className="icon-box">{tile.icon}</span>
              <span className="min-w-0">
                <b className="block">{tile.value}</b>
                <span className="block text-[0.875rem]">{tile.label}</span>
              </span>
            </div>
          ),
        )}
      </div>

      <nav className="cl-chips" aria-label="Show">
        {FILTERS.map(([key, label]) => (
          <Link key={key} href={href(key)} scroll={false} aria-current={filter === key ? 'page' : undefined}>
            {label} ({entries.filter((entry) => matches(entry, key)).length})
          </Link>
        ))}
      </nav>

      {days.length === 0 ? (
        <div className="glass glass-dim glass-pad wl-empty">
          <span className="icon-box">{ICON.hourglass}</span>
          <p className="font-medium">{filter === 'all' ? 'No one is waiting' : 'Nobody here right now'}</p>
          <p className="text-soft">Clients join from full days.</p>
        </div>
      ) : (
        days.map((date) => {
          const people = shown.filter((entry) => entry.day === date);
          const line = entries.filter((entry) => entry.day === date);
          const open = line.find((entry) => entry.status === 'waiting')?.openTimes ?? [];
          const away = Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
          return (
            <section key={date} id={`day-${date}`} className="glass glass-dim wl-day scroll-mt-6" aria-labelledby={`day-title-${date}`}>
              <header className="wl-day-head">
                <span className="wl-date" aria-hidden="true">
                  <span>{day(date, { month: 'short' })}</span>
                  <b>{Number(date.slice(8))}</b>
                </span>
                <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-4.25rem)]">
                  <h2 id={`day-title-${date}`} className="admin-h2 !text-[1.125rem]">
                    {day(date, { weekday: 'long', month: 'long', day: 'numeric' })}
                  </h2>
                  <p className="text-[0.875rem] text-soft">
                    {away === 0 ? 'Today' : away === 1 ? 'Tomorrow' : `In ${away} days`} · {line.length} waiting
                  </p>
                </div>
                <div className="wl-open">
                  {open.length > 0 ? (
                    <>
                      <span className="text-[0.8125rem] text-soft">Open now</span>
                      <span className="flex flex-wrap justify-end gap-1">
                        {open.slice(0, 4).map((start) => (
                          <span key={start} className="time-pill">
                            {formatTime(start)}
                          </span>
                        ))}
                      </span>
                    </>
                  ) : (
                    <span className="text-[0.8125rem] text-soft">Fully booked</span>
                  )}
                </div>
                <Link className="btn btn-outline btn-sm" href={`/admin/schedule/?date=${date}`}>
                  {ICON.calendar}
                  <span>Calendar</span>
                </Link>
              </header>
              <ol className="wl-list">
                {people.map((entry) => (
                  <Person key={entry.id} entry={entry} place={line.indexOf(entry) + 1} />
                ))}
              </ol>
            </section>
          );
        })
      )}
    </div>
  );
}
